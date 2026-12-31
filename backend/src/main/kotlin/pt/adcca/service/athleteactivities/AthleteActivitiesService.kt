package pt.adcca.service.athleteactivities

import java.util.UUID
import org.springframework.stereotype.Service
import org.springframework.transaction.annotation.Transactional
import pt.adcca.controller.dto.ActivityChangePreview
import pt.adcca.controller.dto.ActivityChoice
import pt.adcca.controller.dto.ActivityChoicesResponse
import pt.adcca.controller.dto.ActivityName
import pt.adcca.controller.dto.ActivityRemovalPreview
import pt.adcca.controller.dto.AthleteActivitiesResponse
import pt.adcca.controller.dto.AthleteActivityResponse
import pt.adcca.controller.dto.AthleteActivityTeam
import pt.adcca.controller.dto.ReplacedActivity
import pt.adcca.controller.dto.TeamChoice
import pt.adcca.error.BadRequestException
import pt.adcca.error.Messages
import pt.adcca.model.Activity
import pt.adcca.model.Athlete
import pt.adcca.model.Enrollment
import pt.adcca.model.EnrollmentStatus
import pt.adcca.model.TeamAthlete
import pt.adcca.repository.ActivityRepository
import pt.adcca.repository.EnrollmentRepository
import pt.adcca.repository.EnrollmentSubmissionRepository
import pt.adcca.repository.TeamRepository
import pt.adcca.repository.findLatestOf
import pt.adcca.service.ActivityEligibility
import pt.adcca.service.AthleteArchivingService
import pt.adcca.service.CancelledEnrollmentSettlementService
import pt.adcca.service.CapacityHelper
import pt.adcca.service.EnrollmentStatusResolver
import pt.adcca.service.PendingPurchases
import pt.adcca.service.defaultTeamAmong

/**
 * The activities an athlete has now, with their teams, as their page lists them, and what the dialogs
 * that change them need: the activities and teams to choose from, and what each change does. The
 * changes themselves are [AthleteActivityChangeService]'s.
 */
@Service
class AthleteActivitiesService(
    private val liveActivities: LiveActivities,
    private val planner: ActivityChangePlanner,
    private val pricing: ActivityChangePricing,
    private val statusResolver: EnrollmentStatusResolver,
    private val capacityHelper: CapacityHelper,
    private val activityRepository: ActivityRepository,
    private val enrollmentRepository: EnrollmentRepository,
    private val submissionRepository: EnrollmentSubmissionRepository,
    private val teamRepository: TeamRepository,
    private val settlementService: CancelledEnrollmentSettlementService,
    private val archivingService: AthleteArchivingService,
    private val pendingPurchases: PendingPurchases,
) {

    @Transactional(readOnly = true)
    fun list(athleteId: UUID): AthleteActivitiesResponse {
        val athlete = liveActivities.requireAthlete(athleteId)
        val live = liveActivities.of(athleteId)
        val seats = liveActivities.seatsOf(athleteId, live)
        return AthleteActivitiesResponse(
            seasons = liveActivities.seasons(),
            activities = live.map { it.toResponse(athlete, live, seats[it.id].orEmpty()) },
            consentsOnFile = submissionRepository.findLatestOf(athleteId)?.consentsPending == false,
        )
    }

    /**
     * The activities and teams of [season] open to the athlete, and those they are already in. Both go
     * from the youngest up, so the athlete's own level comes before those they would play up in.
     */
    @Transactional(readOnly = true)
    fun choices(athleteId: UUID, season: String): ActivityChoicesResponse {
        val athlete = liveActivities.requireAthlete(athleteId)
        if (season !in liveActivities.seasons()) throw BadRequestException(Messages.SEASON_NOT_FOUND)
        val live = liveActivities.of(athleteId).filter { it.activity.season == season }
        val teams = teamRepository.findBySeason(season)
            .sortedWith(compareBy({ youngestFirst(it.activity) }, { it.name }))
        val seated = liveActivities.seatsOf(athleteId, live).values.flatten().map { it.team.id }.toSet()
        val teamsByActivity = teams.groupBy { it.activity.id }
        val activities = openTo(athlete, season, enrolledIn = live.map { it.activity.id }.toSet())
            .sortedWith(compareBy({ it.sport }, ::youngestFirst, { it.level }))
        val confirmed = confirmedIn(activities)
        return ActivityChoicesResponse(
            activities = activities.map { activity ->
                ActivityChoice(
                    activityId = activity.id!!,
                    sport = activity.sport,
                    level = activity.level,
                    places = capacityHelper.decide(
                        currentConfirmed = confirmed[activity.id] ?: 0,
                        maxCapacity = activity.maxAthletes,
                        waitlistEnabled = activity.waitlistEnabled,
                    ),
                    enrolled = live.any { it.activity.id == activity.id },
                    playsUp = ActivityEligibility.playsUp(athlete, activity),
                    defaultTeamId = defaultTeamAmong(activity, teamsByActivity[activity.id].orEmpty())?.id,
                    hasTeams = activity.id in teamsByActivity,
                )
            },
            teams = teams
                .filter { it.id in seated || ActivityEligibility.mayPlayFor(athlete, it.activity) }
                .map { TeamChoice(it.id!!, it.activity.id!!, it.name, it.activity.sport, it.activity.level) },
        )
    }

    private fun youngestFirst(activity: Activity): Int = -(activity.birthYears.maxOrNull() ?: 0)

    /**
     * The activities of [season] the athlete may join, playing up included, and those they are in. A
     * level offered at two timetables is one choice, the one the athlete is in if any.
     */
    private fun openTo(athlete: Athlete, season: String, enrolledIn: Set<UUID?>): List<Activity> =
        activityRepository.findBySeason(season)
            .filter {
                it.id in enrolledIn || ActivityEligibility.isEligible(athlete, it) ||
                    ActivityEligibility.isPlayingUp(athlete, it)
            }
            .sortedWith(compareBy({ it.id !in enrolledIn }, { it.createdAt }))
            .distinctBy { it.sport to it.level }

    private fun confirmedIn(activities: List<Activity>): Map<UUID, Long> {
        val ids = activities.map { it.id!! }.ifEmpty { return emptyMap() }
        return enrollmentRepository.findRosterKeys(ids, EnrollmentStatus.ACTIVE)
            .groupingBy { it.activityId }.eachCount().mapValues { it.value.toLong() }
    }

    /** What joining [activityId], or changing [enrollmentId] to it, does. */
    @Transactional(readOnly = true)
    fun previewChange(athleteId: UUID, activityId: UUID, enrollmentId: UUID?): ActivityChangePreview {
        val plan = planner.plan(athleteId, activityId, enrollmentId, statusResolver::forecast)
        val (endedPlaces, endedWaits) = plan.ended.partition { it.status == EnrollmentStatus.ACTIVE }
        val leftPlaces = endedPlaces + listOfNotNull(plan.moved.takeIf { plan.keepsPlace })
        return ActivityChangePreview(
            waitlisted = plan.waitlisted,
            cost = pricing.costOf(plan),
            promotes = leftPlaces.any { freesPlaceForNext(it.activity) },
            keeps = plan.kept.map { it.activity.toName() },
            stopsWaitingFor = endedWaits.map { it.activity.toName() },
            ends = endedPlaces.map { it.activity.toName() },
        )
    }

    /** What removing [enrollmentId] does. */
    @Transactional(readOnly = true)
    fun previewRemoval(athleteId: UUID, enrollmentId: UUID): ActivityRemovalPreview {
        val athlete = liveActivities.requireNotArchived(athleteId)
        val live = liveActivities.of(athleteId)
        val enrollment = live.requireById(enrollmentId)
        val (before, after) = pricing.withAndWithout(enrollment)
        val last = live.size == 1
        return ActivityRemovalPreview(
            monthlyBefore = before,
            monthlyAfter = after,
            promotes = enrollment.status == EnrollmentStatus.ACTIVE && freesPlaceForNext(enrollment.activity),
            invoices = settlementService.fromThisMonth(enrollment),
            athleteArchived = last,
            parentArchived = last && archivingService.archivesParent(athlete),
            pendingPurchases = if (last) pendingPurchases.ofAthlete(athleteId) else emptyList(),
        )
    }

    /** Whether one athlete leaving [activity] lets the first on its waiting list in. */
    private fun freesPlaceForNext(activity: Activity): Boolean {
        val id = activity.id!!
        val confirmed = enrollmentRepository.countByActivityIdAndStatus(id, EnrollmentStatus.ACTIVE)
        return capacityHelper.freeSpots(confirmed - 1, activity.maxAthletes) > 0 &&
            enrollmentRepository.countByActivityIdAndStatus(id, EnrollmentStatus.WAITLISTED) > 0
    }

    private fun Enrollment.toResponse(athlete: Athlete, live: List<Enrollment>, seats: List<TeamAthlete>) =
        AthleteActivityResponse(
            enrollmentId = id!!,
            season = activity.season,
            activityId = activity.id!!,
            sport = activity.sport,
            level = activity.level,
            status = status.name,
            teams = seats.map { seat ->
                AthleteActivityTeam(
                    teamId = seat.team.id!!,
                    activityId = seat.team.activity.id!!,
                    name = seat.team.name,
                    level = seat.team.activity.level,
                    jerseyNumber = seat.jerseyNumber,
                    position = seat.position,
                    playsUp = ActivityEligibility.playsUp(athlete, seat.team.activity),
                )
            },
            waitingFor = live.firstOrNull { it.id == replacedByEnrollmentId }?.activity?.toName(),
            replaces = live.filter { it.replacedByEnrollmentId == id }
                .map { ReplacedActivity(it.id!!, it.activity.sport, it.activity.level) },
        )

    private fun Activity.toName() = ActivityName(sport, level)
}
