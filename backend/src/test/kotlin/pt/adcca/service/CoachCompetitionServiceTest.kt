package pt.adcca.service

import java.math.BigDecimal
import java.util.Optional
import java.util.UUID
import org.junit.jupiter.api.Assertions.assertEquals
import org.junit.jupiter.api.Assertions.assertNull
import org.junit.jupiter.api.Assertions.assertThrows
import org.junit.jupiter.api.Test
import org.junit.jupiter.api.extension.ExtendWith
import org.mockito.InjectMocks
import org.mockito.Mock
import org.mockito.junit.jupiter.MockitoExtension
import org.mockito.kotlin.any
import org.mockito.kotlin.verify
import org.mockito.kotlin.whenever
import pt.adcca.controller.dto.UpdateCompetitionRequest
import pt.adcca.error.ForbiddenException
import pt.adcca.error.NotFoundException
import pt.adcca.model.Activity
import pt.adcca.model.Coach
import pt.adcca.model.Season
import pt.adcca.model.Team
import pt.adcca.model.TeamCompetition
import pt.adcca.repository.SeasonRepository
import pt.adcca.repository.TeamCompetitionRepository
import pt.adcca.repository.TeamRepository

@ExtendWith(MockitoExtension::class)
class CoachCompetitionServiceTest {

    @InjectMocks
    private lateinit var service: CoachCompetitionService

    @Mock
    private lateinit var teamRepository: TeamRepository

    @Mock
    private lateinit var teamCompetitionRepository: TeamCompetitionRepository

    @Mock
    private lateinit var seasonRepository: SeasonRepository

    // --- getCompetition ---

    @Test
    fun `getCompetition returns competition for valid coach and season`() {
        val coachId = UUID.randomUUID()
        val teamId = UUID.randomUUID()
        val team = createTeam(teamId, coachId)
        val competition = createCompetition(team, "2025/2026")

        whenever(teamRepository.findByIdWithDetails(teamId)).thenReturn(team)
        whenever(teamCompetitionRepository.findByTeamIdAndSeason(teamId, "2025/2026"))
            .thenReturn(competition)

        val result = service.getCompetition(teamId, coachId, "2025/2026")

        assertEquals(competition.id, result!!.id)
        assertEquals(teamId, result.teamId)
        assertEquals("Liga", result.competitionName)
        assertEquals(3, result.points)
    }

    @Test
    fun `getCompetition returns null when no competition exists`() {
        val coachId = UUID.randomUUID()
        val teamId = UUID.randomUUID()
        val team = createTeam(teamId, coachId)

        whenever(teamRepository.findByIdWithDetails(teamId)).thenReturn(team)
        whenever(teamCompetitionRepository.findByTeamIdAndSeason(teamId, "2025/2026"))
            .thenReturn(null)

        val result = service.getCompetition(teamId, coachId, "2025/2026")

        assertNull(result)
    }

    @Test
    fun `getCompetition uses active season when season param is null`() {
        val coachId = UUID.randomUUID()
        val teamId = UUID.randomUUID()
        val team = createTeam(teamId, coachId)
        val activeSeason = Season(name = "2025/2026", isActive = true).apply { id = UUID.randomUUID() }

        whenever(teamRepository.findByIdWithDetails(teamId)).thenReturn(team)
        whenever(seasonRepository.findByIsActiveTrue()).thenReturn(Optional.of(activeSeason))
        whenever(teamCompetitionRepository.findByTeamIdAndSeason(teamId, "2025/2026"))
            .thenReturn(null)

        val result = service.getCompetition(teamId, coachId, null)

        assertNull(result)
    }

    @Test
    fun `getCompetition throws NotFoundException when team not found`() {
        val teamId = UUID.randomUUID()
        val coachId = UUID.randomUUID()

        whenever(teamRepository.findByIdWithDetails(teamId)).thenReturn(null)

        assertThrows(NotFoundException::class.java) {
            service.getCompetition(teamId, coachId, "2025/2026")
        }
    }

    @Test
    fun `getCompetition throws ForbiddenException when coach not in team`() {
        val coachId = UUID.randomUUID()
        val otherCoachId = UUID.randomUUID()
        val teamId = UUID.randomUUID()
        val team = createTeam(teamId, otherCoachId)

        whenever(teamRepository.findByIdWithDetails(teamId)).thenReturn(team)

        assertThrows(ForbiddenException::class.java) {
            service.getCompetition(teamId, coachId, "2025/2026")
        }
    }

    // --- upsertCompetition (create) ---

    @Test
    fun `upsertCompetition creates new competition when none exists`() {
        val coachId = UUID.randomUUID()
        val teamId = UUID.randomUUID()
        val team = createTeam(teamId, coachId)
        val activeSeason = Season(name = "2025/2026", isActive = true).apply { id = UUID.randomUUID() }
        val request = createRequest()

        whenever(teamRepository.findByIdWithDetails(teamId)).thenReturn(team)
        whenever(seasonRepository.findByIsActiveTrue()).thenReturn(Optional.of(activeSeason))
        whenever(teamCompetitionRepository.findByTeamIdAndSeason(teamId, "2025/2026"))
            .thenReturn(null)
        whenever(teamCompetitionRepository.save(any<TeamCompetition>())).thenAnswer {
            (it.arguments[0] as TeamCompetition).apply { id = UUID.randomUUID() }
        }

        val result = service.upsertCompetition(teamId, coachId, request)

        assertEquals("Liga", result.competitionName)
        assertEquals(1, result.serie)
        assertEquals(10, result.points)
        verify(teamCompetitionRepository).save(any<TeamCompetition>())
    }

    // --- upsertCompetition (update) ---

    @Test
    fun `upsertCompetition updates existing competition`() {
        val coachId = UUID.randomUUID()
        val teamId = UUID.randomUUID()
        val team = createTeam(teamId, coachId)
        val activeSeason = Season(name = "2025/2026", isActive = true).apply { id = UUID.randomUUID() }
        val existing = createCompetition(team, "2025/2026")
        val request = createRequest(competitionName = "Taça", points = 20)

        whenever(teamRepository.findByIdWithDetails(teamId)).thenReturn(team)
        whenever(seasonRepository.findByIsActiveTrue()).thenReturn(Optional.of(activeSeason))
        whenever(teamCompetitionRepository.findByTeamIdAndSeason(teamId, "2025/2026"))
            .thenReturn(existing)
        whenever(teamCompetitionRepository.save(any<TeamCompetition>())).thenAnswer { it.arguments[0] }

        val result = service.upsertCompetition(teamId, coachId, request)

        assertEquals("Taça", result.competitionName)
        assertEquals(20, result.points)
    }

    @Test
    fun `upsertCompetition throws ForbiddenException when coach not in team`() {
        val coachId = UUID.randomUUID()
        val otherCoachId = UUID.randomUUID()
        val teamId = UUID.randomUUID()
        val team = createTeam(teamId, otherCoachId)

        whenever(teamRepository.findByIdWithDetails(teamId)).thenReturn(team)

        assertThrows(ForbiddenException::class.java) {
            service.upsertCompetition(teamId, coachId, createRequest())
        }
    }

    // --- deleteCompetition ---

    @Test
    fun `deleteCompetition deletes for valid coach`() {
        val coachId = UUID.randomUUID()
        val teamId = UUID.randomUUID()
        val team = createTeam(teamId, coachId)
        val activeSeason = Season(name = "2025/2026", isActive = true).apply { id = UUID.randomUUID() }

        whenever(teamRepository.findByIdWithDetails(teamId)).thenReturn(team)
        whenever(seasonRepository.findByIsActiveTrue()).thenReturn(Optional.of(activeSeason))

        service.deleteCompetition(teamId, coachId)

        verify(teamCompetitionRepository).deleteByTeamIdAndSeason(teamId, "2025/2026")
    }

    @Test
    fun `deleteCompetition throws NotFoundException when team not found`() {
        val teamId = UUID.randomUUID()
        val coachId = UUID.randomUUID()

        whenever(teamRepository.findByIdWithDetails(teamId)).thenReturn(null)

        assertThrows(NotFoundException::class.java) {
            service.deleteCompetition(teamId, coachId)
        }
    }

    @Test
    fun `deleteCompetition throws ForbiddenException when coach not in team`() {
        val coachId = UUID.randomUUID()
        val otherCoachId = UUID.randomUUID()
        val teamId = UUID.randomUUID()
        val team = createTeam(teamId, otherCoachId)

        whenever(teamRepository.findByIdWithDetails(teamId)).thenReturn(team)

        assertThrows(ForbiddenException::class.java) {
            service.deleteCompetition(teamId, coachId)
        }
    }

    @Test
    fun `upsertCompetition throws NotFoundException when no active season`() {
        val coachId = UUID.randomUUID()
        val teamId = UUID.randomUUID()
        val team = createTeam(teamId, coachId)

        whenever(teamRepository.findByIdWithDetails(teamId)).thenReturn(team)
        whenever(seasonRepository.findByIsActiveTrue()).thenReturn(Optional.empty())

        assertThrows(NotFoundException::class.java) {
            service.upsertCompetition(teamId, coachId, createRequest())
        }
    }

    // --- Helpers ---

    private fun createTeam(teamId: UUID, coachId: UUID): Team {
        val coach = Coach(name = "Test Coach").apply { id = coachId }
        val activity = Activity(
            sport = "Futsal",
            level = "PETIZES",
            season = "2025/2026",
            price = BigDecimal("30.00"),
            location = "Pavilhão",
        ).apply { id = UUID.randomUUID() }

        return Team(name = "Petizes A", activity = activity).apply {
            id = teamId
            coaches = mutableSetOf(coach)
        }
    }

    private fun createCompetition(team: Team, season: String): TeamCompetition {
        return TeamCompetition(
            team = team,
            season = season,
            competitionName = "Liga",
            serie = 1,
            position = 2,
            points = 3,
            gamesPlayed = 1,
            wins = 1,
            draws = 0,
            losses = 0,
            goalsFor = 3,
            goalsAgainst = 1,
            nextOpponents = listOf("Benfica", "Porto"),
        ).apply { id = UUID.randomUUID() }
    }

    private fun createRequest(
        competitionName: String = "Liga",
        points: Int = 10,
    ): UpdateCompetitionRequest {
        return UpdateCompetitionRequest(
            competitionName = competitionName,
            serie = 1,
            position = 1,
            points = points,
            gamesPlayed = 5,
            wins = 3,
            draws = 1,
            losses = 1,
            goalsFor = 10,
            goalsAgainst = 5,
            nextOpponents = listOf("Sporting"),
        )
    }
}
