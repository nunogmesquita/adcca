package pt.adcca.service

import java.math.BigDecimal
import java.util.UUID
import org.junit.jupiter.api.Assertions.assertFalse
import org.junit.jupiter.api.Assertions.assertTrue
import org.junit.jupiter.api.Test
import org.junit.jupiter.api.assertThrows
import pt.adcca.error.ForbiddenException
import pt.adcca.model.Activity
import pt.adcca.model.Coach
import pt.adcca.model.Team

class CoachTeamAccessTest {

    private val staff = coach("Staff")
    private val head = coach("Head")
    private val stranger = coach("Stranger")

    private fun coach(name: String) = Coach(name = name).apply { id = UUID.randomUUID() }

    private fun team(headCoach: Coach?, vararg staffCoaches: Coach): Team {
        val activity = Activity(
            sport = "Futsal",
            level = "Iniciados",
            season = "2026/2027",
            price = BigDecimal("30.00"),
            location = "Pavilhão",
        ).apply {
            id = UUID.randomUUID()
            coach = headCoach
        }
        return Team(name = "Iniciados A", activity = activity).apply {
            id = UUID.randomUUID()
            coaches = staffCoaches.toMutableSet()
        }
    }

    @Test
    fun `a coach on the team staff can open it`() {
        assertTrue(CoachTeamAccess.canAccess(team(head, staff), staff.id!!))
    }

    @Test
    fun `the head coach of the activity can open every team of it without being on the staff`() {
        assertTrue(CoachTeamAccess.canAccess(team(head, staff), head.id!!))
    }

    @Test
    fun `any other coach cannot open the team`() {
        assertFalse(CoachTeamAccess.canAccess(team(head, staff), stranger.id!!))
        assertFalse(CoachTeamAccess.canAccess(team(null), stranger.id!!))
    }

    @Test
    fun `require refuses a coach outside the team with a forbidden error`() {
        val ex = assertThrows<ForbiddenException> { CoachTeamAccess.require(team(head, staff), stranger.id!!) }
        assertTrue(ex.message == CoachTeamAccess.FORBIDDEN)
    }
}
