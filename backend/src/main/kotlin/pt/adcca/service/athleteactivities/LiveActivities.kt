package pt.adcca.service.athleteactivities

import java.util.UUID
import org.springframework.stereotype.Component
import pt.adcca.error.BadRequestException
import pt.adcca.error.Messages
import pt.adcca.error.NotFoundException
import pt.adcca.model.Athlete
import pt.adcca.model.Enrollment
import pt.adcca.model.EnrollmentStatus
import pt.adcca.model.TeamAthlete
import pt.adcca.repository.AthleteRepository
import pt.adcca.repository.EnrollmentRepository
import pt.adcca.repository.SeasonRepository
import pt.adcca.repository.TeamAthleteRepository
import pt.adcca.repository.findCurrentAndLaterNames

/** What an athlete is enrolled in now: ACTIVE or WAITLISTED, in the current season or a later one. */
@Component
class LiveActivities(
    private val athleteRepository: AthleteRepository,
    private val enrollmentRepository: EnrollmentRepository,
    private val seasonRepository: SeasonRepository,
    private val teamAthleteRepository: TeamAthleteRepository,
) {

    /** The current season, then any later one already created. */
    fun seasons(): List<String> = seasonRepository.findCurrentAndLaterNames()

    /** In the order the athlete page lists them: by season, sport and level. */
    fun of(athleteId: UUID): List<Enrollment> {
        val seasons = seasons().toSet()
        return enrollmentRepository.findByAthleteId(athleteId)
            .filter { it.status == EnrollmentStatus.ACTIVE || it.status == EnrollmentStatus.WAITLISTED }
            .filter { it.activity.season in seasons }
            .sortedWith(compareBy({ it.activity.season }, { it.activity.sport }, { it.activity.level }))
    }

    /** The athlete's teams, by the id of the enrolment in [live] each belongs to (see [seatsByEnrollment]). */
    fun seatsOf(athleteId: UUID, live: List<Enrollment>): Map<UUID, List<TeamAthlete>> {
        val seats = live.map { it.activity.season }.distinct()
            .flatMap { teamAthleteRepository.findByAthleteIdAndSeason(athleteId, it) }
        return seatsByEnrollment(live, seats)
    }

    fun requireAthlete(athleteId: UUID): Athlete = athleteRepository.findById(athleteId)
        .orElseThrow { NotFoundException(Messages.ATHLETE_NOT_FOUND.format(athleteId)) }

    /** An archived athlete has to be restored before their activities change. */
    fun requireNotArchived(athleteId: UUID): Athlete = requireAthlete(athleteId).also {
        if (it.deletedAt != null) throw BadRequestException(Messages.ATHLETE_ARCHIVED_RESTORE_FIRST)
    }
}

/** The enrolment with [id] among an athlete's live ones; it may have ended since the page was opened. */
internal fun List<Enrollment>.requireById(id: UUID): Enrollment =
    firstOrNull { it.id == id } ?: throw NotFoundException(Messages.ATHLETE_ACTIVITY_GONE)

/**
 * The enrolment each of an athlete's [seats] belongs to: the one in the team's own activity, else the
 * first in its sport, since any ACTIVE enrolment in the sport opens its other teams (playing up). By
 * enrolment id; a waiting enrolment has no teams yet.
 */
internal fun seatsByEnrollment(live: List<Enrollment>, seats: List<TeamAthlete>): Map<UUID, List<TeamAthlete>> {
    val active = live.filter { it.status == EnrollmentStatus.ACTIVE }
    return seats.mapNotNull { seat ->
        val team = seat.team.activity
        val inSport = active.filter { it.activity.season == team.season && it.activity.sport == team.sport }
        val owner = inSport.firstOrNull { it.activity.id == team.id } ?: inSport.firstOrNull()
        owner?.let { it.id!! to seat }
    }.groupBy({ it.first }, { it.second })
}
