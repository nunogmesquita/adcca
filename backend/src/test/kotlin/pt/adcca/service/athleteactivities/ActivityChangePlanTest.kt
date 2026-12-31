package pt.adcca.service.athleteactivities

import java.math.BigDecimal
import java.time.LocalDate
import java.util.UUID
import org.assertj.core.api.Assertions.assertThat
import org.assertj.core.api.Assertions.assertThatThrownBy
import org.junit.jupiter.api.Test
import pt.adcca.error.BadRequestException
import pt.adcca.model.Activity
import pt.adcca.model.Athlete
import pt.adcca.model.Enrollment
import pt.adcca.model.EnrollmentStatus
import pt.adcca.model.EnrollmentSubmission
import pt.adcca.model.Parent
import pt.adcca.model.Team
import pt.adcca.model.TeamAthlete
import pt.adcca.model.TeamAthleteId
import pt.adcca.model.enums.Gender
import pt.adcca.model.enums.ParentRelation

class ActivityChangePlanTest {

    private val today = LocalDate.of(2026, 12, 30)
    private val parent = Parent(name = "Carla", email = "c@test.com", relation = ParentRelation.MAE)
    private val athlete =
        Athlete(name = "Martim", birthDate = LocalDate.of(2015, 4, 2), gender = Gender.M, parent = parent)
    private val submission = EnrollmentSubmission(athlete = athlete, parent = parent, season = SEASON)

    @Test
    fun `a new activity is a new enrolment, from today or from when the activity starts`() {
        val started = planActivityChange(athlete, activity("Voleibol"), null, emptyList(), waitlisted = false)
        assertThat(started.moved).isNull()
        assertThat(started.keepsPlace).isFalse()
        assertThat(started.startDate(today)).isEqualTo(today)

        val later = activity("Voleibol").apply { startDate = LocalDate.of(2027, 2, 1) }
        assertThat(planActivityChange(athlete, later, null, emptyList(), waitlisted = false).startDate(today))
            .isEqualTo(LocalDate.of(2027, 2, 1))
    }

    @Test
    fun `with a place in the new activity the enrolment becomes one in it, since when it was`() {
        val current = enrollment(activity("Futsal"), start = LocalDate.of(2026, 9, 5))

        val plan = planActivityChange(athlete, activity("Voleibol"), current, listOf(current), waitlisted = false)

        assertThat(plan.moved).isSameAs(current)
        assertThat(plan.keepsPlace).isTrue()
        assertThat(plan.kept).isEmpty()
        assertThat(plan.ended).isEmpty()
        assertThat(plan.startDate(today)).isEqualTo(LocalDate.of(2026, 9, 5))
    }

    @Test
    fun `a full activity keeps the current place until there is one, and drops an earlier wait`() {
        val awaited = enrollment(activity("Futsal", "Iniciados"), EnrollmentStatus.WAITLISTED)
        val current = enrollment(activity("Futsal")).apply {
            replacedByEnrollmentId = awaited.id
            feeOverrideAmount = BigDecimal("12.00")
        }

        val plan = planActivityChange(
            athlete,
            activity("Voleibol"),
            current,
            listOf(current, awaited),
            waitlisted = true,
        )

        assertThat(plan.moved).isNull()
        assertThat(plan.kept).containsExactly(current)
        assertThat(plan.ended).containsExactly(awaited)
        val waiting = plan.newEnrollment(submission, today)
        assertThat(waiting.status).isEqualTo(EnrollmentStatus.WAITLISTED)
        assertThat(waiting.feeOverrideAmount).isEqualByComparingTo("12.00")
    }

    @Test
    fun `a waiting athlete changed to an activity with room gets the place`() {
        val current = enrollment(activity("Futsal"), EnrollmentStatus.WAITLISTED)

        val plan = planActivityChange(athlete, activity("Voleibol"), current, listOf(current), waitlisted = false)

        assertThat(plan.moved).isSameAs(current)
        assertThat(plan.keepsPlace).isFalse()
        assertThat(plan.ended).isEmpty()
        assertThat(plan.startDate(today)).isEqualTo(today)
    }

    @Test
    fun `changing the wait that would replace a place gives the new activity to that place`() {
        val waiting = enrollment(activity("Futsal", "Iniciados"), EnrollmentStatus.WAITLISTED)
        val place = enrollment(activity("Futsal")).apply { replacedByEnrollmentId = waiting.id }
        val live = listOf(place, waiting)

        val withRoom = planActivityChange(athlete, activity("Voleibol"), waiting, live, waitlisted = false)
        assertThat(withRoom.moved).isSameAs(place)
        assertThat(withRoom.ended).containsExactly(waiting)

        val full = planActivityChange(athlete, activity("Voleibol"), waiting, live, waitlisted = true)
        assertThat(full.kept).containsExactly(place)
        assertThat(full.ended).containsExactly(waiting)
    }

    @Test
    fun `an activity the athlete is in, or waits for, or is too old for, is refused`() {
        val inIt = enrollment(activity("Futsal"))
        val waitsForIt = enrollment(activity("Voleibol"), EnrollmentStatus.WAITLISTED)
        val live = listOf(inIt, waitsForIt)

        assertThatThrownBy { requireMayJoin(athlete, activity("Futsal"), live) }
            .isInstanceOf(BadRequestException::class.java).hasMessageContaining("inscrito em Futsal")
        assertThatThrownBy { requireMayJoin(athlete, activity("Voleibol"), live) }
            .isInstanceOf(BadRequestException::class.java).hasMessageContaining("lista de espera de Voleibol")
        assertThatThrownBy { requireMayJoin(athlete, activity("Xadrez", years = listOf(2017)), live) }
            .isInstanceOf(BadRequestException::class.java)

        requireMayJoin(athlete, activity("Futsal", season = "2027/2028"), live)
        requireMayJoin(athlete, activity("Xadrez", years = listOf(2013, 2014)), live)
    }

    @Test
    fun `a team belongs to the enrolment in its own activity, else to the first of its sport`() {
        val infantis = enrollment(activity("Futsal", "Infantis"))
        val iniciados = enrollment(activity("Futsal", "Iniciados"))
        val waiting = enrollment(activity("Voleibol"), EnrollmentStatus.WAITLISTED)
        val own = seat(iniciados.activity)
        val playingUp = seat(activity("Futsal", "Juvenis"))
        val notYet = seat(waiting.activity)

        val seats = seatsByEnrollment(listOf(infantis, iniciados, waiting), listOf(own, playingUp, notYet))

        assertThat(seats).isEqualTo(mapOf(iniciados.id to listOf(own), infantis.id to listOf(playingUp)))
    }

    private fun activity(
        sport: String,
        level: String = "Infantis",
        season: String = SEASON,
        years: List<Int> = listOf(2015),
    ) = Activity(
        sport = sport,
        level = level,
        season = season,
        price = BigDecimal("25.00"),
        location = "Pavilhão",
        birthYears = years,
    ).apply { id = UUID.randomUUID() }

    private fun enrollment(
        activity: Activity,
        status: EnrollmentStatus = EnrollmentStatus.ACTIVE,
        start: LocalDate = LocalDate.of(2026, 9, 1),
    ) = Enrollment(submission, athlete, activity, effectiveStartDate = start, status = status)
        .apply { id = UUID.randomUUID() }

    private fun seat(activity: Activity): TeamAthlete {
        val team = Team(name = activity.level, activity = activity).apply { id = UUID.randomUUID() }
        return TeamAthlete(TeamAthleteId(team.id!!, UUID.randomUUID()), team, athlete)
    }

    private companion object {
        const val SEASON = "2026/2027"
    }
}
