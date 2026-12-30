package pt.adcca.service.athleteactivities

import java.time.Clock
import java.time.LocalDate
import java.util.UUID
import org.springframework.context.ApplicationEventPublisher
import org.springframework.stereotype.Service
import org.springframework.transaction.annotation.Transactional
import pt.adcca.controller.dto.AddAthleteActivityRequest
import pt.adcca.controller.dto.ChangeAthleteActivityRequest
import pt.adcca.controller.dto.InvoiceAdjustment
import pt.adcca.error.BadRequestException
import pt.adcca.error.ConflictException
import pt.adcca.error.Messages
import pt.adcca.error.NotFoundException
import pt.adcca.model.Activity
import pt.adcca.model.ArchivedReason
import pt.adcca.model.Athlete
import pt.adcca.model.ConsentSource
import pt.adcca.model.Enrollment
import pt.adcca.model.EnrollmentOrigin
import pt.adcca.model.EnrollmentStatus
import pt.adcca.model.EnrollmentSubmission
import pt.adcca.model.TeamAthlete
import pt.adcca.repository.EnrollmentRepository
import pt.adcca.repository.EnrollmentSubmissionRepository
import pt.adcca.repository.TeamRepository
import pt.adcca.repository.findLatestOf
import pt.adcca.service.AdminEnrollmentService
import pt.adcca.service.AthleteArchivingService
import pt.adcca.service.AthleteEventService
import pt.adcca.service.CancelledInvoiceNotices
import pt.adcca.service.EmailService
import pt.adcca.service.EnrollmentCancellationService
import pt.adcca.service.EnrollmentStatusResolver
import pt.adcca.service.EnrollmentsActivatedEvent
import pt.adcca.service.TeamService
import pt.adcca.service.WaitlistPromotionService
import pt.adcca.service.emailLabel
import pt.adcca.service.familychanges.SubmissionSnapshot

/** The club adds, changes or removes an activity of an athlete, from the athlete's page. */
@Service
class AthleteActivityChangeService(
    private val liveActivities: LiveActivities,
    private val planner: ActivityChangePlanner,
    private val statusResolver: EnrollmentStatusResolver,
    private val submissionRepository: EnrollmentSubmissionRepository,
    private val enrollmentRepository: EnrollmentRepository,
    private val teamRepository: TeamRepository,
    private val teamService: TeamService,
    private val adminEnrollmentService: AdminEnrollmentService,
    private val cancellationService: EnrollmentCancellationService,
    private val promotionService: WaitlistPromotionService,
    private val archivingService: AthleteArchivingService,
    private val athleteEventService: AthleteEventService,
    private val cancelledInvoiceNotices: CancelledInvoiceNotices,
    private val emailService: EmailService,
    private val eventPublisher: ApplicationEventPublisher,
    private val clock: Clock,
) {

    /** Enrols the athlete, or puts them on the waiting list of a full activity, and tells the guardian. */
    @Transactional
    fun add(athleteId: UUID, request: AddAthleteActivityRequest) {
        val plan = planAsShown(athleteId, request.activityId, null, request.waitlisted)
        val athlete = plan.athlete
        val submission = clubSubmission(athlete, plan.target.season, request.paperConsents)
        val enrollment = plan.newEnrollment(submission, LocalDate.now(clock))
        submission.enrollments.add(enrollment)
        submission.snapshot = SubmissionSnapshot.of(submission)
        submissionRepository.saveAndFlush(submission)
        athleteEventService.activityAdded(enrollment)

        if (!plan.waitlisted) {
            joinTeams(athleteId, plan.target, request.teamIds)
            eventPublisher.publishEvent(EnrollmentsActivatedEvent(listOf(enrollment.id!!)))
        }
        emailService.sendEnrollmentChanges(
            athlete.parent,
            athlete.name,
            listOf(enrollment.emailLabel(null)),
            emptyList(),
            plan.target.season,
        )
    }

    /**
     * Changes the activity an enrolment is for, or only its teams. It stays the same enrolment, so a month
     * already billed is not billed again, and a fixed or suspended fee goes with it. The guardian is not told.
     */
    @Transactional
    fun change(athleteId: UUID, enrollmentId: UUID, request: ChangeAthleteActivityRequest) {
        liveActivities.requireNotArchived(athleteId)
        val live = liveActivities.of(athleteId)
        val current = live.requireById(enrollmentId)
        val seats = liveActivities.seatsOf(athleteId, live)
        if (current.activity.id == request.activityId) {
            if (current.status == EnrollmentStatus.ACTIVE) {
                changeTeams(athleteId, current.activity, seats[current.id].orEmpty(), request.teamIds)
            }
            return
        }
        val plan = planAsShown(athleteId, request.activityId, enrollmentId, request.waitlisted)
        recordChange(plan, from = plan.moved ?: current)
        if (plan.waitlisted) {
            waitForPlace(plan, current)
        } else {
            val left = (plan.ended + plan.moved!!).flatMap { seats[it.id].orEmpty() }
            moveTo(plan, plan.moved, left, request.teamIds)
        }
    }

    /** Cancels an enrolment with the admin's decisions on its invoices; without any other, the athlete is archived. */
    @Transactional
    fun remove(athleteId: UUID, enrollmentId: UUID, adjustments: List<InvoiceAdjustment>) {
        val athlete = liveActivities.requireNotArchived(athleteId)
        val live = liveActivities.of(athleteId)
        val enrollment = live.requireById(enrollmentId)
        athleteEventService.activityRemoved(enrollment)
        // Its own teams too, which another enrolment in the sport would otherwise keep.
        leaveTeams(athleteId, liveActivities.seatsOf(athleteId, live)[enrollmentId].orEmpty())
        val (_, cancelledInvoices) = cancelledInvoiceNotices.collect(athlete.parent.id!!) {
            adminEnrollmentService.cancelSettled(enrollment, adjustments)
        }
        emailService.sendEnrollmentChanges(
            athlete.parent,
            athlete.name,
            emptyList(),
            listOf(adminEnrollmentService.activityLabel(enrollment)),
            enrollment.activity.season,
            cancelledInvoices,
        )
        if (live.size == 1) archivingService.archive(athleteId, ArchivedReason.NO_LIVE_ENROLLMENTS)
    }

    /** The plan, with the place held; refused if places ran out, or opened, since the dialog was shown. */
    private fun planAsShown(
        athleteId: UUID,
        activityId: UUID,
        enrollmentId: UUID?,
        waitlisted: Boolean,
    ): ActivityChangePlan {
        val plan = planner.plan(athleteId, activityId, enrollmentId, statusResolver::resolve)
        if (plan.waitlisted != waitlisted) {
            throw ConflictException(
                Messages.ACTIVITY_PLACES_CHANGED.format(plan.target.sport, plan.target.level),
                code = PLACES_CHANGED,
            )
        }
        return plan
    }

    /** The guardian's earlier answers carry over; with none, the club has to have them on paper. */
    private fun clubSubmission(athlete: Athlete, season: String, paperConsents: Boolean): EnrollmentSubmission {
        val submission = EnrollmentSubmission(athlete, athlete.parent, season, origin = EnrollmentOrigin.CLUB)
        submission.carryConsentsFrom(submissionRepository.findLatestOf(athlete.id!!))
        if (submission.consentsPending) {
            if (!paperConsents) throw BadRequestException(Messages.ENROLLMENT_PAPER_CONSENTS_REQUIRED)
            submission.recordConsents(
                cancel = true,
                data = true,
                image = athlete.imageConsent,
                source = ConsentSource.PAPER,
            )
        }
        return submission
    }

    /** The history has the change itself, and any other place or wait that ends with it. */
    private fun recordChange(plan: ActivityChangePlan, from: Enrollment) {
        athleteEventService.activityChanged(plan.athlete.id!!, from.activity, plan.target, plan.waitlisted)
        plan.ended.filter { it.id != from.id }.forEach { athleteEventService.activityRemoved(it) }
    }

    /** The target is full: a place on its waiting list, last in line, that later takes over from what is kept. */
    private fun waitForPlace(plan: ActivityChangePlan, current: Enrollment) {
        plan.ended.forEach(cancellationService::cancel)
        val waiting = plan.newEnrollment(current.submission, LocalDate.now(clock))
        current.submission.enrollments.add(waiting)
        enrollmentRepository.saveAndFlush(waiting)
        plan.kept.forEach { it.replacedByEnrollmentId = waiting.id }
    }

    private fun moveTo(plan: ActivityChangePlan, moved: Enrollment, seats: List<TeamAthlete>, teamIds: List<UUID>) {
        val athleteId = plan.athlete.id!!
        val oldActivityId = moved.activity.id!!
        moved.effectiveStartDate = plan.startDate(LocalDate.now(clock))
        moved.activity = plan.target
        moved.status = EnrollmentStatus.ACTIVE
        enrollmentRepository.saveAndFlush(moved)

        leaveTeams(athleteId, seats, staying = teamIds)
        plan.ended.forEach(cancellationService::cancel)
        joinTeams(athleteId, plan.target, teamIds)
        if (plan.keepsPlace) {
            promotionService.promoteForActivity(oldActivityId)
        } else {
            eventPublisher.publishEvent(EnrollmentsActivatedEvent(listOf(moved.id!!)))
        }
    }

    private fun changeTeams(athleteId: UUID, activity: Activity, seats: List<TeamAthlete>, teamIds: List<UUID>) {
        val before = seats.map { it.team }
        if (before.map { it.id }.toSet() == teamIds.toSet()) return
        leaveTeams(athleteId, seats, staying = teamIds)
        putInTeams(athleteId, activity, teamIds)
        val after = teamRepository.findAllById(teamIds)
        athleteEventService.activityTeamsChanged(
            athleteId,
            activity,
            from = before.map { it.name }.sorted(),
            to = after.map { it.name }.sorted(),
        )
    }

    /** Puts the athlete in the teams the admin picked; an activity with no team yet gets its first one. */
    private fun joinTeams(athleteId: UUID, activity: Activity, teamIds: List<UUID>) {
        val activityId = activity.id!!
        if (teamIds.isEmpty() && teamRepository.findByActivityIdIn(listOf(activityId)).isEmpty()) {
            teamService.assignAthleteToDefaultTeam(activityId, athleteId)
        }
        putInTeams(athleteId, activity, teamIds)
    }

    private fun putInTeams(athleteId: UUID, activity: Activity, teamIds: List<UUID>) {
        teamIds.distinct().forEach { id ->
            val team = teamRepository.findById(id)
                .orElseThrow { NotFoundException(Messages.TEAM_NOT_FOUND.format(id)) }
            if (team.activity.sport != activity.sport || team.activity.season != activity.season) {
                throw BadRequestException(
                    Messages.TEAM_OF_OTHER_SPORT.format(team.name, activity.sport, activity.season),
                )
            }
            teamService.addAthletes(id, listOf(athleteId))
        }
    }

    private fun leaveTeams(athleteId: UUID, seats: List<TeamAthlete>, staying: List<UUID> = emptyList()) {
        seats.map { it.team.id!! }.filter { it !in staying }.forEach { teamService.removeAthlete(it, athleteId) }
    }

    companion object {
        /** The problem `code` when the places in the activity are not as the dialog said. */
        const val PLACES_CHANGED = "PLACES_CHANGED"
    }
}
