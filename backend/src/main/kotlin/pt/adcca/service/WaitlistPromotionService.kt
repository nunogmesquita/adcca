package pt.adcca.service

import java.time.LocalDate
import java.util.UUID
import org.springframework.stereotype.Service
import org.springframework.transaction.annotation.Transactional
import pt.adcca.model.Activity
import pt.adcca.model.ColoniasEdition
import pt.adcca.model.ColoniasEnrollment
import pt.adcca.model.ColoniasEnrollmentStatus
import pt.adcca.model.Enrollment
import pt.adcca.model.EnrollmentStatus
import pt.adcca.model.FeriasDesportivasEdition
import pt.adcca.model.FeriasDesportivasEnrollment
import pt.adcca.model.FeriasDesportivasEnrollmentStatus
import pt.adcca.repository.ActivityRepository
import pt.adcca.repository.ColoniasEditionRepository
import pt.adcca.repository.ColoniasEnrollmentRepository
import pt.adcca.repository.EnrollmentRepository
import pt.adcca.repository.FeriasDesportivasEditionRepository
import pt.adcca.repository.FeriasDesportivasEnrollmentRepository

/**
 * Promotes waitlisted athletes to confirmed enrollments when spots free up in an activity —
 * either because a confirmed enrollment was cancelled or because an admin raised the activity's
 * maximum. Promotion is FIFO (oldest waitlisted first) and fills every currently free spot.
 *
 * Kept separate from the enrollment services so it can be reused by both the cancellation flow
 * (AdminEnrollmentService) and the capacity-increase flow (ActivityService) without a circular
 * dependency.
 */
@Service
class WaitlistPromotionService(
    private val enrollmentRepository: EnrollmentRepository,
    private val activityRepository: ActivityRepository,
    private val teamService: TeamService,
    private val emailService: EmailService,
    private val capacityHelper: CapacityHelper,
    private val coloniasEnrollmentRepository: ColoniasEnrollmentRepository,
    private val coloniasEditionRepository: ColoniasEditionRepository,
    private val feriasEnrollmentRepository: FeriasDesportivasEnrollmentRepository,
    private val feriasEditionRepository: FeriasDesportivasEditionRepository,
    private val eventPublisher: org.springframework.context.ApplicationEventPublisher,
    private val feriasAvailability: FeriasAvailability,
) {

    /**
     * Promotes as many oldest-waitlisted enrollments as currently fit the activity's free spots.
     *
     * Never demotes: if the activity is over capacity (e.g. after lowering the max), free spots is
     * zero and nothing happens. Each promoted enrollment is flipped to ACTIVE, gets the athlete
     * assigned to the default team, and triggers a waitlist-opening email to the parent.
     *
     * @return the number of enrollments promoted
     */
    @Transactional
    fun promoteForActivity(activityId: UUID): Int {
        // Row-locked like the enrollment paths, so two concurrent cancellations can't both see
        // the same free spots and over-promote.
        val activity = activityRepository.findByIdForUpdate(activityId) ?: return 0

        val confirmed = enrollmentRepository.countByActivityIdAndStatus(activityId, EnrollmentStatus.ACTIVE)
        val free = capacityHelper.freeSpots(confirmed, activity.maxAthletes)
        if (free <= 0) return 0

        val toPromote = enrollmentRepository
            .findByActivityIdAndStatusOrderByCreatedAtAsc(activityId, EnrollmentStatus.WAITLISTED)
            .take(free)
        toPromote.forEach { promote(it, activity) }
        return toPromote.size
    }

    private fun promote(enrollment: Enrollment, activity: Activity) {
        enrollment.status = EnrollmentStatus.ACTIVE
        // Billing starts from the promotion date (an athlete held on the waitlist is only billed once
        // they actually get a secured spot), never before the activity has started.
        enrollment.effectiveStartDate = BillingCalendar.effectiveStartDate(activity.startDate, LocalDate.now())
        enrollmentRepository.save(enrollment)

        val athlete = enrollment.athlete
        teamService.assignAthleteToDefaultTeam(activityId = activity.id!!, athleteId = athlete.id!!)

        emailService.sendWaitlistOpening(
            parent = enrollment.submission.parent,
            athleteName = athlete.name,
            activity = "${activity.sport} - ${activity.level}",
            season = activity.season,
        )

        eventPublisher.publishEvent(EnrollmentsActivatedEvent(listOf(enrollment.id!!)))
    }

    /**
     * Promotes as many oldest-waitlisted Colónias enrollments as fit the edition's free spots.
     * Confirmed = not waitlisted and not cancelled. Never demotes.
     */
    @Transactional
    fun promoteForColoniasEdition(editionId: UUID): Int {
        // Row-locked like the enrollment paths, so two concurrent cancellations can't both see
        // the same free spots and over-promote.
        val edition = coloniasEditionRepository.findByIdForUpdate(editionId) ?: return 0

        val confirmed = coloniasEnrollmentRepository
            .countByEditionIdAndWaitlistedFalseAndStatusNot(editionId, ColoniasEnrollmentStatus.CANCELLED)
        val free = capacityHelper.freeSpots(confirmed, edition.maxCapacity)
        if (free <= 0) return 0

        val toPromote = coloniasEnrollmentRepository
            .findByEditionIdAndWaitlistedTrueOrderByCreatedAtAsc(editionId)
            // A cancelled place keeps its waitlisted flag; it must not take the free spot.
            .filter { it.status != ColoniasEnrollmentStatus.CANCELLED }
            .take(free)
        toPromote.forEach { promoteColonias(it, edition) }
        return toPromote.size
    }

    private fun promoteColonias(enrollment: ColoniasEnrollment, edition: ColoniasEdition) {
        enrollment.waitlisted = false
        coloniasEnrollmentRepository.save(enrollment)
        eventPublisher.publishEvent(
            CampEnrollmentConfirmedEvent(CampProgram.COLONIAS, enrollment.id!!, enrollment.billingMonth),
        )
        emailService.sendEditionWaitlistOpening(
            email = enrollment.parent.email,
            parentName = enrollment.parent.name,
            childName = enrollment.childName,
            editionName = edition.name,
        )
    }

    /**
     * Promotes the oldest waitlisted Férias bookings whose every day now has a place (capacity is per
     * day). A booking promoted here takes its places before the next one is looked at. Never demotes.
     */
    @Transactional
    fun promoteForFeriasEdition(editionId: UUID): Int {
        // Row-locked like the enrollment paths, so two concurrent cancellations can't both see
        // the same free places and over-promote.
        val edition = feriasEditionRepository.findByIdForUpdate(editionId) ?: return 0
        var promoted = 0
        feriasEnrollmentRepository.findByEditionIdAndWaitlistedTrueOrderByCreatedAtAsc(editionId)
            .filter { it.status != FeriasDesportivasEnrollmentStatus.CANCELLED }
            .forEach { booking ->
                val days = booking.selectedDays.map { java.time.LocalDate.parse(it) }
                if (feriasAvailability.fullDays(edition, days).isEmpty()) {
                    promoteFerias(booking, edition)
                    feriasEnrollmentRepository.flush()
                    promoted++
                }
            }
        return promoted
    }

    private fun promoteFerias(enrollment: FeriasDesportivasEnrollment, edition: FeriasDesportivasEdition) {
        enrollment.waitlisted = false
        feriasEnrollmentRepository.save(enrollment)
        eventPublisher.publishEvent(
            CampEnrollmentConfirmedEvent(CampProgram.FERIAS, enrollment.id!!, enrollment.billingMonth),
        )
        emailService.sendEditionWaitlistOpening(
            email = enrollment.parent.email,
            parentName = enrollment.parent.name,
            childName = enrollment.childName,
            editionName = edition.name,
        )
    }
}
