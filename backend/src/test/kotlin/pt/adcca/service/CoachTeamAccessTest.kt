package pt.adcca.service

import java.math.BigDecimal
import java.util.Optional
import java.util.UUID
import org.junit.jupiter.api.Assertions.assertEquals
import org.junit.jupiter.api.Assertions.assertFalse
import org.junit.jupiter.api.Assertions.assertTrue
import org.junit.jupiter.api.BeforeEach
import org.junit.jupiter.api.Test
import org.junit.jupiter.api.assertThrows
import org.mockito.kotlin.any
import org.mockito.kotlin.mock
import org.mockito.kotlin.whenever
import pt.adcca.error.ForbiddenException
import pt.adcca.model.Activity
import pt.adcca.model.Coach
import pt.adcca.model.Season
import pt.adcca.model.Team
import pt.adcca.repository.SeasonRepository
import pt.adcca.repository.TeamRepository

class CoachTeamAccessTest {

    private val staff = coach("Staff")
    private val head = coach("Head")
    private val futsalColleague = coach("Futsal colleague")
    private val stranger = coach("Stranger")

    private val teamRepository: TeamRepository = mock()
    private val seasonRepository: SeasonRepository = mock()
    private val access = CoachTeamAccess(teamRepository, seasonRepository)

    private fun coach(name: String) = Coach(name = name).apply { id = UUID.randomUUID() }

    @BeforeEach
    fun setUp() {
        whenever(seasonRepository.findByIsActiveTrue()).thenReturn(Optional.of(Season(name = "2026/2027", isActive = true)))
        whenever(teamRepository.findSportsEverCoachedBy(any())).thenReturn(emptyList())
        whenever(teamRepository.findSportsEverCoachedBy(futsalColleague.id!!)).thenReturn(listOf("Futsal"))
        whenever(teamRepository.findSportsEverCoachedBy(stranger.id!!)).thenReturn(listOf("Voleibol"))
    }

    private fun team(headCoach: Coach?, vararg staffCoaches: Coach, season: String = "2026/2027"): Team {
        val activity = Activity(
            sport = "Futsal",
            level = "Iniciados",
            season = season,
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
    fun `a coach on the team staff reads and changes it`() {
        assertTrue(access.canRead(team(head, staff), staff.id!!))
        assertTrue(access.canWrite(team(head, staff), staff.id!!))
    }

    @Test
    fun `the head coach of the activity reads and changes every team of it without being on the staff`() {
        assertTrue(access.canRead(team(head, staff), head.id!!))
        assertTrue(access.canWrite(team(head, staff), head.id!!))
    }

    @Test
    fun `a coach of the same sport reads another coach's team, of any season, but never changes it`() {
        assertTrue(access.canRead(team(head, staff), futsalColleague.id!!))
        assertTrue(access.canRead(team(head, staff, season = "2024/2025"), futsalColleague.id!!))
        assertFalse(access.canWrite(team(head, staff), futsalColleague.id!!))
    }

    @Test
    fun `a coach of another sport neither reads nor changes the team`() {
        assertFalse(access.canRead(team(head, staff), stranger.id!!))
        assertFalse(access.canRead(team(null), stranger.id!!))
        assertFalse(access.canWrite(team(head, staff), stranger.id!!))
    }

    @Test
    fun `a coach's own team of a past season is read-only, a future one stays editable`() {
        assertTrue(access.canRead(team(head, staff, season = "2025/2026"), staff.id!!))
        assertFalse(access.canWrite(team(head, staff, season = "2025/2026"), staff.id!!))
        assertTrue(access.canWrite(team(head, staff, season = "2027/2028"), staff.id!!))
    }

    @Test
    fun `nothing is past before a season is active`() {
        whenever(seasonRepository.findByIsActiveTrue()).thenReturn(Optional.empty())
        assertTrue(access.canWrite(team(head, staff, season = "2020/2021"), staff.id!!))
    }

    @Test
    fun `require refuses a coach of another sport with a forbidden error`() {
        val ex = assertThrows<ForbiddenException> { access.require(team(head, staff), stranger.id!!, TeamAccess.READ) }
        assertEquals(CoachTeamAccess.FORBIDDEN, ex.message)
    }

    @Test
    fun `require says a team the coach only reads cannot be changed`() {
        val ex = assertThrows<ForbiddenException> {
            access.require(team(head, staff), futsalColleague.id!!, TeamAccess.WRITE)
        }
        assertEquals(CoachTeamAccess.READ_ONLY, ex.message)
    }
}
