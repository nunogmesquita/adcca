package pt.adcca.service

import java.math.BigDecimal
import java.time.LocalDate
import java.util.UUID
import org.junit.jupiter.api.Assertions.assertEquals
import org.junit.jupiter.api.Assertions.assertNotNull
import org.junit.jupiter.api.Assertions.assertNull
import org.junit.jupiter.api.Assertions.assertThrows
import org.junit.jupiter.api.Test
import org.junit.jupiter.api.extension.ExtendWith
import org.mockito.InjectMocks
import org.mockito.Mock
import org.mockito.junit.jupiter.MockitoExtension
import org.mockito.kotlin.any
import org.mockito.kotlin.eq
import org.mockito.kotlin.whenever
import pt.adcca.controller.dto.DocumentResponse
import pt.adcca.controller.dto.UpdateClinicalStatusRequest
import pt.adcca.error.ForbiddenException
import pt.adcca.error.NotFoundException
import pt.adcca.model.Activity
import pt.adcca.model.Athlete
import pt.adcca.model.AthleteClinicalStatus
import pt.adcca.model.Coach
import pt.adcca.model.Parent
import pt.adcca.model.Team
import pt.adcca.model.TeamAthlete
import pt.adcca.model.TeamAthleteId
import pt.adcca.model.enums.ClinicalStatus
import pt.adcca.model.enums.DocumentType
import pt.adcca.model.enums.EntityType
import pt.adcca.model.enums.Gender
import pt.adcca.model.enums.ParentRelation
import pt.adcca.repository.AthleteClinicalStatusRepository
import pt.adcca.repository.TeamRepository

@ExtendWith(MockitoExtension::class)
class CoachSquadServiceTest {

    @InjectMocks
    private lateinit var service: CoachSquadService

    @Mock
    private lateinit var teamRepository: TeamRepository

    @Mock
    private lateinit var athleteClinicalStatusRepository: AthleteClinicalStatusRepository

    @Mock
    private lateinit var documentService: DocumentService

    // --- getSquad ---

    @Test
    fun `getSquad returns athletes with clinical status and photo`() {
        val coachId = UUID.randomUUID()
        val athleteId = UUID.randomUUID()
        val teamId = UUID.randomUUID()
        val team = createTeamWithAthlete(teamId, coachId, athleteId, jerseyNumber = 7)

        val clinicalStatus = AthleteClinicalStatus(
            team = team,
            athlete = team.teamAthletes[0].athlete,
            status = ClinicalStatus.INJURED,
            injuryDescription = "Entorse",
            expectedReturn = LocalDate.of(2026, 3, 1),
            notes = "Fisioterapia",
        ).apply { id = UUID.randomUUID() }

        whenever(teamRepository.findByIdWithDetails(teamId)).thenReturn(team)
        whenever(athleteClinicalStatusRepository.findByTeamId(teamId))
            .thenReturn(listOf(clinicalStatus))
        whenever(documentService.getDocuments(EntityType.ATHLETE, athleteId))
            .thenReturn(listOf(createPhotoDoc(athleteId)))

        val result = service.getSquad(teamId, coachId)

        assertEquals(1, result.size)
        val athlete = result[0]
        assertEquals(athleteId, athlete.athleteId)
        assertEquals("Test Athlete", athlete.name)
        assertEquals(7, athlete.jerseyNumber)
        assertEquals("https://s3.example.com/photo.jpg", athlete.photoUrl)
        assertNotNull(athlete.clinicalStatus)
        assertEquals(ClinicalStatus.INJURED, athlete.clinicalStatus!!.status)
        assertEquals("Entorse", athlete.clinicalStatus.injuryDescription)
    }

    @Test
    fun `getSquad returns athletes without clinical status`() {
        val coachId = UUID.randomUUID()
        val athleteId = UUID.randomUUID()
        val teamId = UUID.randomUUID()
        val team = createTeamWithAthlete(teamId, coachId, athleteId)

        whenever(teamRepository.findByIdWithDetails(teamId)).thenReturn(team)
        whenever(athleteClinicalStatusRepository.findByTeamId(teamId)).thenReturn(emptyList())
        whenever(documentService.getDocuments(eq(EntityType.ATHLETE), any())).thenReturn(emptyList())

        val result = service.getSquad(teamId, coachId)

        assertEquals(1, result.size)
        assertNull(result[0].clinicalStatus)
        assertNull(result[0].photoUrl)
    }

    @Test
    fun `getSquad throws NotFoundException when team not found`() {
        val teamId = UUID.randomUUID()
        val coachId = UUID.randomUUID()

        whenever(teamRepository.findByIdWithDetails(teamId)).thenReturn(null)

        assertThrows(NotFoundException::class.java) {
            service.getSquad(teamId, coachId)
        }
    }

    @Test
    fun `getSquad throws ForbiddenException when coach not in team`() {
        val coachId = UUID.randomUUID()
        val otherCoachId = UUID.randomUUID()
        val teamId = UUID.randomUUID()
        val team = createTeamWithAthlete(teamId, otherCoachId, UUID.randomUUID())

        whenever(teamRepository.findByIdWithDetails(teamId)).thenReturn(team)

        assertThrows(ForbiddenException::class.java) {
            service.getSquad(teamId, coachId)
        }
    }

    @Test
    fun `getSquad sorts athletes by jersey number with nulls last`() {
        val coachId = UUID.randomUUID()
        val teamId = UUID.randomUUID()
        val team = createTeamWithMultipleAthletes(teamId, coachId)

        whenever(teamRepository.findByIdWithDetails(teamId)).thenReturn(team)
        whenever(athleteClinicalStatusRepository.findByTeamId(teamId)).thenReturn(emptyList())
        whenever(documentService.getDocuments(eq(EntityType.ATHLETE), any())).thenReturn(emptyList())

        val result = service.getSquad(teamId, coachId)

        assertEquals(3, result.size)
        assertEquals(1, result[0].jerseyNumber)
        assertEquals(10, result[1].jerseyNumber)
        assertNull(result[2].jerseyNumber)
    }

    // --- updateClinicalStatus ---

    @Test
    fun `updateClinicalStatus creates new clinical status`() {
        val coachId = UUID.randomUUID()
        val athleteId = UUID.randomUUID()
        val teamId = UUID.randomUUID()
        val team = createTeamWithAthlete(teamId, coachId, athleteId)

        val request = UpdateClinicalStatusRequest(
            status = ClinicalStatus.INJURED,
            injuryDescription = "Rotura muscular",
            expectedReturn = LocalDate.of(2026, 4, 1),
            notes = "Repouso absoluto",
        )

        whenever(teamRepository.findByIdWithDetails(teamId)).thenReturn(team)
        whenever(athleteClinicalStatusRepository.findByTeamIdAndAthleteId(teamId, athleteId))
            .thenReturn(null)
        whenever(athleteClinicalStatusRepository.save(any<AthleteClinicalStatus>())).thenAnswer {
            (it.arguments[0] as AthleteClinicalStatus).apply { id = UUID.randomUUID() }
        }
        whenever(documentService.getDocuments(EntityType.ATHLETE, athleteId)).thenReturn(emptyList())

        val result = service.updateClinicalStatus(teamId, athleteId, coachId, request)

        assertEquals(athleteId, result.athleteId)
        assertNotNull(result.clinicalStatus)
        assertEquals(ClinicalStatus.INJURED, result.clinicalStatus!!.status)
        assertEquals("Rotura muscular", result.clinicalStatus.injuryDescription)
    }

    @Test
    fun `updateClinicalStatus updates existing clinical status`() {
        val coachId = UUID.randomUUID()
        val athleteId = UUID.randomUUID()
        val teamId = UUID.randomUUID()
        val team = createTeamWithAthlete(teamId, coachId, athleteId)

        val existing = AthleteClinicalStatus(
            team = team,
            athlete = team.teamAthletes[0].athlete,
            status = ClinicalStatus.INJURED,
            injuryDescription = "Old injury",
        ).apply { id = UUID.randomUUID() }

        val request = UpdateClinicalStatusRequest(
            status = ClinicalStatus.AVAILABLE,
        )

        whenever(teamRepository.findByIdWithDetails(teamId)).thenReturn(team)
        whenever(athleteClinicalStatusRepository.findByTeamIdAndAthleteId(teamId, athleteId))
            .thenReturn(existing)
        whenever(athleteClinicalStatusRepository.save(any<AthleteClinicalStatus>())).thenAnswer {
            it.arguments[0]
        }
        whenever(documentService.getDocuments(EntityType.ATHLETE, athleteId)).thenReturn(emptyList())

        val result = service.updateClinicalStatus(teamId, athleteId, coachId, request)

        assertEquals(ClinicalStatus.AVAILABLE, result.clinicalStatus!!.status)
        // When AVAILABLE, injury fields should be cleared
        assertNull(result.clinicalStatus.injuryDescription)
        assertNull(result.clinicalStatus.expectedReturn)
    }

    @Test
    fun `updateClinicalStatus throws NotFoundException when athlete not in team`() {
        val coachId = UUID.randomUUID()
        val athleteId = UUID.randomUUID()
        val otherAthleteId = UUID.randomUUID()
        val teamId = UUID.randomUUID()
        val team = createTeamWithAthlete(teamId, coachId, otherAthleteId)

        whenever(teamRepository.findByIdWithDetails(teamId)).thenReturn(team)

        val request = UpdateClinicalStatusRequest(status = ClinicalStatus.INJURED)

        assertThrows(NotFoundException::class.java) {
            service.updateClinicalStatus(teamId, athleteId, coachId, request)
        }
    }

    @Test
    fun `updateClinicalStatus throws ForbiddenException when coach not in team`() {
        val coachId = UUID.randomUUID()
        val otherCoachId = UUID.randomUUID()
        val athleteId = UUID.randomUUID()
        val teamId = UUID.randomUUID()
        val team = createTeamWithAthlete(teamId, otherCoachId, athleteId)

        whenever(teamRepository.findByIdWithDetails(teamId)).thenReturn(team)

        val request = UpdateClinicalStatusRequest(status = ClinicalStatus.INJURED)

        assertThrows(ForbiddenException::class.java) {
            service.updateClinicalStatus(teamId, athleteId, coachId, request)
        }
    }

    // --- Helpers ---

    private fun createTeamWithAthlete(
        teamId: UUID,
        coachId: UUID,
        athleteId: UUID,
        jerseyNumber: Int? = null,
    ): Team {
        val coach = Coach(name = "Test Coach").apply { id = coachId }
        val parent = Parent(
            name = "Test Parent",
            email = "parent@example.com",
            relation = ParentRelation.MAE,
        ).apply { id = UUID.randomUUID() }
        val athlete = Athlete(
            name = "Test Athlete",
            birthDate = LocalDate.of(2015, 3, 10),
            gender = Gender.M,
            healthNumber = "123456789",
            height = 140,
            weight = 35,
            parent = parent,
        ).apply { id = athleteId }
        val activity = Activity(
            sport = "Futsal",
            level = "PETIZES",
            season = "2025/2026",
            price = BigDecimal("30.00"),
            location = "Pavilhão",
        ).apply { id = UUID.randomUUID() }

        val team = Team(name = "Petizes A", activity = activity).apply {
            id = teamId
            coaches = mutableSetOf(coach)
        }

        val teamAthlete = TeamAthlete(
            id = TeamAthleteId(teamId = teamId, athleteId = athleteId),
            team = team,
            athlete = athlete,
            jerseyNumber = jerseyNumber,
        )
        team.teamAthletes = mutableListOf(teamAthlete)

        return team
    }

    private fun createTeamWithMultipleAthletes(teamId: UUID, coachId: UUID): Team {
        val coach = Coach(name = "Test Coach").apply { id = coachId }
        val parent = Parent(
            name = "Test Parent",
            email = "parent@example.com",
            relation = ParentRelation.MAE,
        ).apply { id = UUID.randomUUID() }
        val activity = Activity(
            sport = "Futsal",
            level = "PETIZES",
            season = "2025/2026",
            price = BigDecimal("30.00"),
            location = "Pavilhão",
        ).apply { id = UUID.randomUUID() }

        val team = Team(name = "Petizes A", activity = activity).apply {
            id = teamId
            coaches = mutableSetOf(coach)
        }

        val athletes = listOf(
            createAthleteWithJersey(team, parent, "Athlete A", 10),
            createAthleteWithJersey(team, parent, "Athlete B", null),
            createAthleteWithJersey(team, parent, "Athlete C", 1),
        )
        team.teamAthletes = athletes.toMutableList()

        return team
    }

    private fun createAthleteWithJersey(
        team: Team,
        parent: Parent,
        name: String,
        jerseyNumber: Int?,
    ): TeamAthlete {
        val athleteId = UUID.randomUUID()
        val athlete = Athlete(
            name = name,
            birthDate = LocalDate.of(2015, 1, 1),
            gender = Gender.M,
            parent = parent,
        ).apply { id = athleteId }

        return TeamAthlete(
            id = TeamAthleteId(teamId = team.id!!, athleteId = athleteId),
            team = team,
            athlete = athlete,
            jerseyNumber = jerseyNumber,
        )
    }

    private fun createPhotoDoc(athleteId: UUID): DocumentResponse {
        return DocumentResponse(
            id = UUID.randomUUID().toString(),
            entityType = EntityType.ATHLETE.name,
            entityId = athleteId.toString(),
            docType = DocumentType.PHOTO.name,
            fileName = "photo.jpg",
            contentType = "image/jpeg",
            fileSize = 1024L,
            downloadUrl = "https://s3.example.com/photo.jpg",
            uploadedAt = "2025-01-01T00:00:00Z",
        )
    }
}
