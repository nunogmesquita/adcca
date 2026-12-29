package pt.adcca

import java.math.BigDecimal
import java.time.Instant
import java.time.LocalDate
import org.springframework.beans.factory.annotation.Autowired
import pt.adcca.model.Activity
import pt.adcca.model.Athlete
import pt.adcca.model.Coach
import pt.adcca.model.Enrollment
import pt.adcca.model.EnrollmentStatus
import pt.adcca.model.EnrollmentSubmission
import pt.adcca.model.Parent
import pt.adcca.model.ScheduleSlot
import pt.adcca.model.Team
import pt.adcca.model.TeamAthlete
import pt.adcca.model.TeamAthleteId
import pt.adcca.model.TeamEvent
import pt.adcca.model.enums.Gender
import pt.adcca.model.enums.ParentRelation
import pt.adcca.model.enums.TeamEventType
import pt.adcca.repository.ActivityRepository
import pt.adcca.repository.AthleteRepository
import pt.adcca.repository.CoachRepository
import pt.adcca.repository.EnrollmentSubmissionRepository
import pt.adcca.repository.ParentRepository
import pt.adcca.repository.SeasonRepository
import pt.adcca.repository.TeamEventRepository
import pt.adcca.repository.TeamRepository

/** Activities, teams and enrolled athletes for the tests about squads. */
abstract class TeamTestSupport : IntegrationTestBase() {

    @Autowired protected lateinit var seasonRepository: SeasonRepository
    @Autowired protected lateinit var activityRepository: ActivityRepository
    @Autowired protected lateinit var coachRepository: CoachRepository
    @Autowired protected lateinit var parentRepository: ParentRepository
    @Autowired protected lateinit var athleteRepository: AthleteRepository
    @Autowired protected lateinit var submissionRepository: EnrollmentSubmissionRepository
    @Autowired protected lateinit var teamRepository: TeamRepository
    @Autowired protected lateinit var eventRepository: TeamEventRepository

    protected fun activity(
        level: String,
        sport: String = "Futsal",
        season: String = SEASON,
        schedule: List<ScheduleSlot> = emptyList(),
    ): Activity = activityRepository.save(
        Activity(
            sport = sport,
            level = level,
            season = season,
            schedule = schedule,
            price = BigDecimal("30.00"),
            location = "Pavilhão",
            program = "Regular",
        ),
    )

    /** An athlete with a parent of their own, enrolled in [activity]. */
    protected fun enrol(
        name: String,
        activity: Activity,
        status: EnrollmentStatus = EnrollmentStatus.ACTIVE,
        birthDate: LocalDate = LocalDate.of(2013, 3, 1),
    ): Athlete {
        val parent = parentRepository.save(
            Parent(
                name = "$name Parent",
                email = "parent-${System.nanoTime()}@test.com",
                relation = ParentRelation.MAE,
                nif = "999999990",
            ),
        )
        val athlete = athleteRepository.save(
            Athlete(name = name, birthDate = birthDate, gender = Gender.M, parent = parent),
        )
        val submission = EnrollmentSubmission(
            athlete = athlete,
            parent = parent,
            season = activity.season,
            consentCancel = true,
            consentData = true,
        )
        submission.enrollments.add(
            Enrollment(submission = submission, athlete = athlete, activity = activity, status = status),
        )
        submissionRepository.save(submission)
        return athlete
    }

    /** A team of [activity]; when [numbered], its athletes wear 1, 2, 3… in the order given. */
    protected fun teamOf(
        name: String,
        activity: Activity,
        staff: Coach?,
        vararg athletes: Athlete,
        numbered: Boolean = false,
    ): Team {
        val team = Team(name = name, activity = activity)
        staff?.let { team.coaches.add(it) }
        teamRepository.saveAndFlush(team)
        athletes.forEachIndexed { i, athlete ->
            val seat = TeamAthlete(TeamAthleteId(team.id!!, athlete.id!!), team, athlete)
            if (numbered) seat.jerseyNumber = i + 1
            team.teamAthletes.add(seat)
        }
        return teamRepository.saveAndFlush(team)
    }

    /** A team with an activity of its own; what the portal offers a team depends on a real [level]. */
    protected fun teamOf(
        name: String,
        vararg staff: Coach,
        level: String = name,
        sport: String = "Futsal",
        season: String = SEASON,
    ): Team {
        val team = Team(name = name, activity = activity(level, sport, season))
        team.coaches.addAll(staff)
        return teamRepository.saveAndFlush(team)
    }

    protected fun event(of: Team, type: TeamEventType, start: String, end: String): TeamEvent =
        eventRepository.saveAndFlush(TeamEvent(of.id!!, type, null, Instant.parse(start), Instant.parse(end)))

    protected companion object {
        const val SEASON = "2026/2027"
    }
}
