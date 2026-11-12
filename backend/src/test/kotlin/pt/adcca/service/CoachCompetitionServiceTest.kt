package pt.adcca.service

import java.math.BigDecimal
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
import pt.adcca.controller.dto.CompetitionDetailsRequest
import pt.adcca.controller.dto.UpdateCompetitionRequest
import pt.adcca.error.BadRequestException
import pt.adcca.error.ForbiddenException
import pt.adcca.error.NotFoundException
import pt.adcca.model.Activity
import pt.adcca.model.Coach
import pt.adcca.model.Team
import pt.adcca.model.GameDetails
import pt.adcca.model.TeamCompetition
import pt.adcca.model.TeamEvent
import pt.adcca.model.enums.TeamEventType
import pt.adcca.repository.GameDetailsRepository
import pt.adcca.repository.TeamCompetitionRepository
import pt.adcca.repository.TeamEventRepository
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
    private lateinit var eventRepository: TeamEventRepository

    @Mock
    private lateinit var gameRepository: GameDetailsRepository

    // --- getCompetition ---

    @Test
    fun `getCompetition returns the competition of the team's own season`() {
        val coachId = UUID.randomUUID()
        val teamId = UUID.randomUUID()
        val team = createTeam(teamId, coachId)
        val competition = createCompetition(team, "2025/2026")

        whenever(teamRepository.findByIdWithDetails(teamId)).thenReturn(team)
        whenever(teamCompetitionRepository.findByTeamIdAndSeason(teamId, "2025/2026"))
            .thenReturn(competition)

        val result = service.getCompetition(teamId, coachId)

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

        val result = service.getCompetition(teamId, coachId)

        assertNull(result)
    }

    @Test
    fun `getCompetition throws NotFoundException when team not found`() {
        val teamId = UUID.randomUUID()
        val coachId = UUID.randomUUID()

        whenever(teamRepository.findByIdWithDetails(teamId)).thenReturn(null)

        assertThrows(NotFoundException::class.java) {
            service.getCompetition(teamId, coachId)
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
            service.getCompetition(teamId, coachId)
        }
    }

    // --- upsertCompetition (create) ---

    @Test
    fun `upsertCompetition creates new competition when none exists`() {
        val coachId = UUID.randomUUID()
        val teamId = UUID.randomUUID()
        val team = createTeam(teamId, coachId)
        val request = createRequest()

        whenever(teamRepository.findByIdWithDetails(teamId)).thenReturn(team)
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
        val existing = createCompetition(team, "2025/2026")
        val request = createRequest(competitionName = "Taça", points = 20)

        whenever(teamRepository.findByIdWithDetails(teamId)).thenReturn(team)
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

        whenever(teamRepository.findByIdWithDetails(teamId)).thenReturn(team)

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
    fun `a past-season team reads, edits and deletes its own season, never the active one`() {
        val coachId = UUID.randomUUID()
        val teamId = UUID.randomUUID()
        val team = createTeam(teamId, coachId, season = "2024/2025")
        val existing = createCompetition(team, "2024/2025")

        whenever(teamRepository.findByIdWithDetails(teamId)).thenReturn(team)
        whenever(teamCompetitionRepository.findByTeamIdAndSeason(teamId, "2024/2025")).thenReturn(existing)
        whenever(teamCompetitionRepository.save(any<TeamCompetition>())).thenAnswer { it.arguments[0] }

        assertEquals(existing.id, service.getCompetition(teamId, coachId)!!.id)
        service.upsertCompetition(teamId, coachId, createRequest(points = 30))
        service.deleteCompetition(teamId, coachId)

        assertEquals(30, existing.points)
        verify(teamCompetitionRepository).deleteByTeamIdAndSeason(teamId, "2024/2025")
    }

    @Test
    fun `upsertCompetition refuses an opponent name over the limit`() {
        val coachId = UUID.randomUUID()
        val teamId = UUID.randomUUID()
        whenever(teamRepository.findByIdWithDetails(teamId)).thenReturn(createTeam(teamId, coachId))

        assertThrows(BadRequestException::class.java) {
            service.upsertCompetition(
                teamId,
                coachId,
                createRequest().copy(nextOpponents = listOf("x".repeat(UpdateCompetitionRequest.MAX_OPPONENT_LENGTH + 1))),
            )
        }
    }

    // --- Helpers ---

    // --- saveDetails ---

    @Test
    fun `saveDetails creates the competition with its results link when the team has none`() {
        val coachId = UUID.randomUUID()
        val teamId = UUID.randomUUID()
        val team = createTeam(teamId, coachId)
        whenever(teamRepository.findByIdWithDetails(teamId)).thenReturn(team)
        whenever(teamCompetitionRepository.findByTeamIdAndSeason(teamId, "2025/2026")).thenReturn(null)
        whenever(teamCompetitionRepository.save(any<TeamCompetition>())).thenAnswer {
            (it.arguments[0] as TeamCompetition).apply { id = UUID.randomUUID() }
        }

        val result = service.saveDetails(
            teamId,
            coachId,
            CompetitionDetailsRequest("  Distrital  ", 2, "https://resultados.fpf.pt/distrital"),
        )

        assertEquals("Distrital", result.competitionName)
        assertEquals(2, result.serie)
        assertEquals("https://resultados.fpf.pt/distrital", result.resultsUrl)
    }

    @Test
    fun `saveDetails keeps the standings and carries a new name to the team's official games`() {
        val coachId = UUID.randomUUID()
        val teamId = UUID.randomUUID()
        val team = createTeam(teamId, coachId)
        val competition = createCompetition(team, "2025/2026")
        val eventId = UUID.randomUUID()
        val official = GameDetails(eventId, pt.adcca.model.enums.HomeAway.HOME, "Vilar").apply {
            this.competition = "Liga"
            this.serie = "1"
        }
        val friendly = GameDetails(UUID.randomUUID(), pt.adcca.model.enums.HomeAway.HOME, "Braga").apply {
            this.official = false
            this.competition = "Liga"
        }
        whenever(teamRepository.findByIdWithDetails(teamId)).thenReturn(team)
        whenever(teamCompetitionRepository.findByTeamIdAndSeason(teamId, "2025/2026")).thenReturn(competition)
        whenever(teamCompetitionRepository.save(any<TeamCompetition>())).thenAnswer { it.arguments[0] }
        val event = TeamEvent(
            teamId = team.id!!,
            type = TeamEventType.GAME,
            startsAt = java.time.Instant.now(),
            endsAt = java.time.Instant.now(),
        ).apply { id = eventId }
        whenever(eventRepository.findByTeamIdAndTypeOrderByStartsAt(teamId, TeamEventType.GAME)).thenReturn(listOf(event))
        whenever(gameRepository.findByEventIdIn(listOf(eventId))).thenReturn(listOf(official, friendly))

        val result = service.saveDetails(teamId, coachId, CompetitionDetailsRequest("Taça", 3, null))

        assertEquals("Taça", result.competitionName)
        assertEquals(3, result.points) // the standings are untouched
        assertEquals("Taça", official.competition)
        assertEquals("3", official.serie)
        assertEquals("Liga", friendly.competition) // a friendly is not part of a competition
    }

    @Test
    fun `saveDetails refuses a results link that is not https`() {
        val coachId = UUID.randomUUID()
        val teamId = UUID.randomUUID()
        whenever(teamRepository.findByIdWithDetails(teamId)).thenReturn(createTeam(teamId, coachId))

        assertThrows(BadRequestException::class.java) {
            service.saveDetails(teamId, coachId, CompetitionDetailsRequest("Liga", 1, "http://fpf.pt/x"))
        }
    }

    private fun createTeam(teamId: UUID, coachId: UUID, season: String = "2025/2026"): Team {
        val coach = Coach(name = "Test Coach").apply { id = coachId }
        val activity = Activity(
            sport = "Futsal",
            level = "PETIZES",
            season = season,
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
