package pt.adcca.service

import java.math.BigDecimal
import java.time.LocalDate
import java.util.Optional
import java.util.UUID
import org.junit.jupiter.api.Assertions.assertEquals
import org.junit.jupiter.api.Assertions.assertFalse
import org.junit.jupiter.api.Assertions.assertNotNull
import org.junit.jupiter.api.Assertions.assertNull
import org.junit.jupiter.api.Assertions.assertThrows
import org.junit.jupiter.api.Assertions.assertTrue
import org.junit.jupiter.api.Test
import org.junit.jupiter.api.extension.ExtendWith
import org.mockito.InjectMocks
import org.mockito.Mock
import org.mockito.junit.jupiter.MockitoExtension
import org.mockito.kotlin.any
import org.mockito.kotlin.eq
import org.mockito.kotlin.never
import org.mockito.kotlin.verify
import org.mockito.kotlin.whenever
import pt.adcca.controller.dto.ScheduleSlotRequest
import pt.adcca.error.BadRequestException
import pt.adcca.error.ConflictException
import pt.adcca.error.NotFoundException
import pt.adcca.model.Activity
import pt.adcca.model.Athlete
import pt.adcca.model.Coach
import pt.adcca.model.Enrollment
import pt.adcca.model.EnrollmentSubmission
import pt.adcca.model.Parent
import pt.adcca.model.Season
import pt.adcca.model.Team
import pt.adcca.model.TeamAthlete
import pt.adcca.model.TeamAthleteId
import pt.adcca.model.enums.PlayerPosition
import pt.adcca.model.TeamCompetition
import pt.adcca.model.enums.Gender
import pt.adcca.model.enums.ParentRelation
import pt.adcca.repository.ActivityRepository
import pt.adcca.repository.AthleteRepository
import pt.adcca.repository.CoachRepository
import pt.adcca.repository.EnrollmentRepository
import pt.adcca.repository.SeasonRepository
import pt.adcca.repository.TeamAthleteRepository
import pt.adcca.repository.TeamCompetitionRepository
import pt.adcca.repository.TeamRepository
import pt.adcca.repository.TeamStaffFunctionRepository

@ExtendWith(MockitoExtension::class)
class TeamServiceTest {

    @InjectMocks
    private lateinit var teamService: TeamService

    @Mock
    private lateinit var teamRepository: TeamRepository

    @Mock
    private lateinit var teamAthleteRepository: TeamAthleteRepository

    @Mock
    private lateinit var activityRepository: ActivityRepository

    @Mock
    private lateinit var athleteRepository: AthleteRepository

    @Mock
    private lateinit var automaticTrainings: AutomaticTrainingsService

    @Mock
    private lateinit var documentService: DocumentService

    @Mock
    private lateinit var coachRepository: CoachRepository

    @Mock
    private lateinit var enrollmentRepository: EnrollmentRepository

    @Mock
    private lateinit var seasonRepository: SeasonRepository

    @Mock
    private lateinit var teamCompetitionRepository: TeamCompetitionRepository

    @Mock
    private lateinit var teamStaffFunctionRepository: TeamStaffFunctionRepository

    @Mock
    private lateinit var coachStaffRoleRepository: pt.adcca.repository.CoachStaffRoleRepository

    @Mock
    private lateinit var galleryAlbumRepository: pt.adcca.repository.GalleryAlbumRepository

    @Mock
    private lateinit var galleryService: pt.adcca.service.gallery.GalleryService

    // --- Helper functions ---

    private fun createActivity(
        sport: String = "Futsal",
        level: String = "Petizes",
        season: String = "2026/2027",
    ): Activity {
        val activity = Activity(
            sport = sport,
            level = level,
            season = season,
            price = BigDecimal("27.00"),
            location = "Pavilhão",
            birthYears = (2005..2020).toList(),
        )
        activity.id = UUID.randomUUID()
        return activity
    }

    private fun createCoach(name: String = "Ricardo Pinto"): Coach {
        val coach = Coach(name = name)
        coach.id = UUID.randomUUID()
        return coach
    }

    private fun createParent(): Parent {
        val parent = Parent(
            name = "Ana Ferreira",
            email = "ana@example.com",
            phone = "912345678",
            relation = ParentRelation.MAE,
            whatsAppConsent = true,
        )
        parent.id = UUID.randomUUID()
        return parent
    }

    private fun createAthlete(name: String = "Tomás Ferreira"): Athlete {
        val athlete = Athlete(
            name = name,
            birthDate = LocalDate.of(2017, 3, 12),
            gender = Gender.M,
            parent = createParent(),
        )
        athlete.id = UUID.randomUUID()
        return athlete
    }

    private fun createTeam(
        name: String = "Equipa A",
        activity: Activity = createActivity(),
        coaches: List<Coach> = emptyList(),
    ): Team {
        val team = Team(name = name, activity = activity, coaches = coaches.toMutableSet())
        team.id = UUID.randomUUID()
        return team
    }

    /** These athletes have an active enrollment in the test activity's sport and season. */
    private fun stubEnrolled(vararg athletes: Athlete) {
        whenever(enrollmentRepository.findActiveAthleteIdsBySeasonAndSport(any(), eq("2026/2027"), eq("Futsal")))
            .thenReturn(athletes.map { it.id!! })
    }

    private fun createSeason(): Season {
        val season = Season(name = "2026/2027", isActive = true)
        season.id = UUID.randomUUID()
        return season
    }

    // --- Tests ---

    @Test
    fun `Should show each team's latest league phase, loaded for all teams in one query`() {
        // Given
        val coachId = UUID.randomUUID()
        val activity = createActivity()
        val team1 = createTeam(name = "Equipa A", activity = activity)
        val team2 = createTeam(name = "Equipa B", activity = activity)
        val firstPhase = TeamCompetition(team = team1, season = "2026/2027", competitionName = "Liga", phase = "1.ª Série")
        val cup = TeamCompetition(
            team = team1,
            season = "2026/2027",
            competitionName = "Taça",
            kind = pt.adcca.model.enums.CompetitionKind.CUP,
        )
        val lastPhase = TeamCompetition(
            team = team1,
            season = "2026/2027",
            competitionName = "Liga",
            phase = "Fase de Campeão",
            position = 2,
        )
        whenever(teamRepository.findByCoachIdAndSeason(coachId, "2026/2027")).thenReturn(listOf(team1, team2))
        whenever(
            teamCompetitionRepository.findByTeamIdInAndSeasonOrderByCreatedAtAsc(
                listOf(team1.id!!, team2.id!!),
                "2026/2027",
            ),
        ).thenReturn(listOf(firstPhase, lastPhase, cup))

        // When
        val result = teamService.getTeamsByCoach(coachId, "2026/2027")

        // Then
        // The card shows the league's latest phase, never the cup.
        val summary = result.single { it.name == "Equipa A" }.competitionSummary
        assertEquals("Fase de Campeão", summary?.phase)
        assertEquals(2, summary?.position)
        assertNull(result.single { it.name == "Equipa B" }.competitionSummary)
    }

    @Test
    fun `A coach's team count leaves out athletes whose enrollment was cancelled`() {
        // Given
        val coachId = UUID.randomUUID()
        val activity = createActivity()
        val team = createTeam(name = "Equipa A", activity = activity)
        val stays = createAthlete("Fica")
        val leaves = createAthlete("Saiu")
        listOf(stays, leaves).forEach {
            team.teamAthletes.add(TeamAthlete(TeamAthleteId(team.id!!, it.id!!), team, it))
        }
        whenever(teamRepository.findByCoachIdAndSeason(coachId, "2026/2027")).thenReturn(listOf(team))
        whenever(teamCompetitionRepository.findByTeamIdInAndSeasonOrderByCreatedAtAsc(listOf(team.id!!), "2026/2027"))
            .thenReturn(emptyList())
        whenever(enrollmentRepository.findActiveAthleteIdsBySeasonAndSport(any(), eq("2026/2027"), eq("Futsal")))
            .thenReturn(listOf(stays.id!!))

        // When
        val result = teamService.getTeamsByCoach(coachId, "2026/2027")

        // Then
        assertEquals(1, result.single().athleteCount)
    }

    @Test
    fun `Should return teams by season and sport`() {
        // Given
        val activity = createActivity()
        val team1 = createTeam(name = "Equipa A", activity = activity)
        val team2 = createTeam(name = "Equipa B", activity = activity)
        whenever(teamRepository.findBySeasonAndSport("2026/2027", "Futsal"))
            .thenReturn(listOf(team1, team2))

        // When
        val result = teamService.getTeamsBySeasonAndSport(season = "2026/2027", sport = "Futsal")

        // Then
        assertEquals(2, result.size)
        assertEquals("Equipa A", result[0].name)
        assertEquals("Equipa B", result[1].name)
    }

    @Test
    fun `Should return teams by season sport and level`() {
        // Given
        val activity = createActivity(level = "Petizes")
        val team1 = createTeam(name = "Equipa A", activity = activity)
        whenever(teamRepository.findBySeasonAndSportAndLevel("2026/2027", "Futsal", "Petizes"))
            .thenReturn(listOf(team1))

        // When
        val result = teamService.getTeamsBySeasonAndSport(season = "2026/2027", sport = "Futsal", level = "Petizes")

        // Then
        assertEquals(1, result.size)
        assertEquals("Equipa A", result[0].name)
        verify(teamRepository).findBySeasonAndSportAndLevel("2026/2027", "Futsal", "Petizes")
    }

    @Test
    fun `Should resolve active season when season is null`() {
        // Given
        val season = createSeason()
        whenever(seasonRepository.findByIsActiveTrue()).thenReturn(Optional.of(season))
        whenever(teamRepository.findBySeasonAndSport("2026/2027", "Futsal"))
            .thenReturn(emptyList())

        // When
        val result = teamService.getTeamsBySeasonAndSport(season = null, sport = "Futsal")

        // Then
        assertEquals(0, result.size)
        verify(seasonRepository).findByIsActiveTrue()
    }

    @Test
    fun `Should throw NotFoundException when no active season`() {
        // Given
        whenever(seasonRepository.findByIsActiveTrue()).thenReturn(Optional.empty())

        // When / Then
        assertThrows(NotFoundException::class.java) {
            teamService.getTeamsBySeasonAndSport(season = null, sport = "Futsal")
        }
    }

    @Test
    fun `Should return team by ID`() {
        // Given
        val team = createTeam()
        whenever(teamRepository.findByIdWithDetails(team.id!!)).thenReturn(team)

        // When
        val result = teamService.getTeamById(team.id!!)

        // Then
        assertEquals("Equipa A", result.name)
    }

    @Test
    fun `Should throw NotFoundException for unknown team ID`() {
        // Given
        val unknownId = UUID.randomUUID()
        whenever(teamRepository.findByIdWithDetails(unknownId)).thenReturn(null)

        // When / Then
        assertThrows(NotFoundException::class.java) {
            teamService.getTeamById(unknownId)
        }
    }

    @Test
    fun `Should create team successfully`() {
        // Given
        val activity = createActivity()
        val coach = createCoach()
        whenever(activityRepository.findByIdWithLevel(activity.id!!)).thenReturn(activity)
        whenever(teamRepository.existsByActivityIdAndName(activity.id!!, "Equipa A")).thenReturn(false)
        whenever(coachRepository.findById(coach.id!!)).thenReturn(Optional.of(coach))
        whenever(teamRepository.save(any<Team>())).thenAnswer { invocation ->
            val savedTeam = invocation.arguments[0] as Team
            savedTeam.id = UUID.randomUUID()
            savedTeam
        }

        // When
        val result = teamService.createTeam(
            activityId = activity.id!!,
            name = "Equipa A",
            coachIds = listOf(coach.id!!),
        )

        // Then
        assertNotNull(result.id)
        assertEquals("Equipa A", result.name)
        assertEquals(1, result.coaches.size)
        assertEquals(coach, result.coaches.first())
        verify(teamRepository).save(any<Team>())
    }

    @Test
    fun `Should create team without coach`() {
        // Given
        val activity = createActivity()
        whenever(activityRepository.findByIdWithLevel(activity.id!!)).thenReturn(activity)
        whenever(teamRepository.existsByActivityIdAndName(activity.id!!, "Equipa B")).thenReturn(false)
        whenever(teamRepository.save(any<Team>())).thenAnswer { invocation ->
            val savedTeam = invocation.arguments[0] as Team
            savedTeam.id = UUID.randomUUID()
            savedTeam
        }

        // When
        val result = teamService.createTeam(
            activityId = activity.id!!,
            name = "Equipa B",
            coachIds = null,
        )

        // Then
        assertNotNull(result.id)
        assertEquals(0, result.coaches.size)
    }

    @Test
    fun `Should throw NotFoundException when activity not found on create`() {
        // Given
        val unknownActivityId = UUID.randomUUID()
        whenever(activityRepository.findByIdWithLevel(unknownActivityId)).thenReturn(null)

        // When / Then
        assertThrows(NotFoundException::class.java) {
            teamService.createTeam(
                activityId = unknownActivityId,
                name = "Equipa A",
                coachIds = null,
            )
        }
    }

    @Test
    fun `Should throw BadRequestException when team name already exists in activity`() {
        // Given
        val activity = createActivity()
        whenever(activityRepository.findByIdWithLevel(activity.id!!)).thenReturn(activity)
        whenever(teamRepository.existsByActivityIdAndName(activity.id!!, "Equipa A")).thenReturn(true)

        // When / Then
        assertThrows(BadRequestException::class.java) {
            teamService.createTeam(
                activityId = activity.id!!,
                name = "Equipa A",
                coachIds = null,
            )
        }
    }

    @Test
    fun `Should update team name and coaches`() {
        // Given
        val activity = createActivity()
        val team = createTeam(name = "Equipa A", activity = activity)
        val newCoach = createCoach("Filipa Sousa")
        whenever(teamRepository.findByIdWithDetails(team.id!!)).thenReturn(team)
        whenever(teamRepository.existsByActivityIdAndName(activity.id!!, "Equipa X")).thenReturn(false)
        whenever(coachRepository.findById(newCoach.id!!)).thenReturn(Optional.of(newCoach))
        whenever(teamRepository.save(any<Team>())).thenAnswer { it.arguments[0] }

        // When
        val result = teamService.updateTeam(
            id = team.id!!,
            name = "Equipa X",
            coachIds = listOf(newCoach.id!!),
        )

        // Then
        assertEquals("Equipa X", result.name)
        assertEquals(1, result.coaches.size)
        assertEquals(newCoach, result.coaches.first())
    }

    @Test
    fun `Should allow update with same name`() {
        // Given
        val activity = createActivity()
        val team = createTeam(name = "Equipa A", activity = activity)
        whenever(teamRepository.findByIdWithDetails(team.id!!)).thenReturn(team)
        whenever(teamRepository.save(any<Team>())).thenAnswer { it.arguments[0] }

        // When
        val result = teamService.updateTeam(
            id = team.id!!,
            name = "Equipa A",
            coachIds = null,
        )

        // Then
        assertEquals("Equipa A", result.name)
        assertEquals(0, result.coaches.size)
    }

    @Test
    fun `Should throw BadRequestException when renaming to existing name`() {
        // Given
        val activity = createActivity()
        val team = createTeam(name = "Equipa A", activity = activity)
        whenever(teamRepository.findByIdWithDetails(team.id!!)).thenReturn(team)
        whenever(teamRepository.existsByActivityIdAndName(activity.id!!, "Equipa B")).thenReturn(true)

        // When / Then
        assertThrows(BadRequestException::class.java) {
            teamService.updateTeam(
                id = team.id!!,
                name = "Equipa B",
                coachIds = null,
            )
        }
    }

    @Test
    fun `Should delete team successfully`() {
        // Given
        val team = createTeam()
        whenever(teamRepository.findById(team.id!!)).thenReturn(Optional.of(team))

        // When
        teamService.deleteTeam(team.id!!)

        // Then
        verify(teamRepository).delete(team)
    }

    @Test
    fun `Should throw NotFoundException when deleting non-existent team`() {
        // Given
        val unknownId = UUID.randomUUID()
        whenever(teamRepository.findById(unknownId)).thenReturn(Optional.empty())

        // When / Then
        assertThrows(NotFoundException::class.java) {
            teamService.deleteTeam(unknownId)
        }
    }

    @Test
    fun `Should add athletes to team`() {
        // Given
        val team = createTeam()
        val athlete1 = createAthlete("Tomás Ferreira")
        val athlete2 = createAthlete("Francisco Costa")
        whenever(teamRepository.findByIdWithDetails(team.id!!)).thenReturn(team)
        whenever(teamAthleteRepository.existsByIdTeamIdAndIdAthleteId(team.id!!, athlete1.id!!)).thenReturn(false)
        whenever(teamAthleteRepository.existsByIdTeamIdAndIdAthleteId(team.id!!, athlete2.id!!)).thenReturn(false)
        whenever(athleteRepository.findById(athlete1.id!!)).thenReturn(Optional.of(athlete1))
        whenever(athleteRepository.findById(athlete2.id!!)).thenReturn(Optional.of(athlete2))
        stubEnrolled(athlete1, athlete2)
        whenever(teamRepository.save(any<Team>())).thenAnswer { it.arguments[0] }

        // When
        val result = teamService.addAthletes(
            teamId = team.id!!,
            athleteIds = listOf(athlete1.id!!, athlete2.id!!),
            jerseyNumbers = mapOf(athlete1.id!! to 7, athlete2.id!! to 10),
        )

        // Then
        assertEquals(2, result.teamAthletes.size)
        assertEquals(7, result.teamAthletes[0].jerseyNumber)
        assertEquals(10, result.teamAthletes[1].jerseyNumber)
    }

    @Test
    fun `Should reject athletes without an active enrollment in the sport and season, listing them`() {
        // Given
        val team = createTeam()
        val enrolled = createAthlete("Com Inscrição")
        val stranger = createAthlete("Sem Inscrição")
        whenever(teamRepository.findByIdWithDetails(team.id!!)).thenReturn(team)
        whenever(teamAthleteRepository.existsByIdTeamIdAndIdAthleteId(any(), any())).thenReturn(false)
        whenever(athleteRepository.findById(enrolled.id!!)).thenReturn(Optional.of(enrolled))
        whenever(athleteRepository.findById(stranger.id!!)).thenReturn(Optional.of(stranger))
        stubEnrolled(enrolled)

        // When
        val error = assertThrows(BadRequestException::class.java) {
            teamService.addAthletes(team.id!!, listOf(enrolled.id!!, stranger.id!!))
        }

        // Then
        assertTrue(error.message!!.contains("Sem Inscrição"))
        assertFalse(error.message!!.contains("Com Inscrição"))
        verify(teamRepository, never()).save(any<Team>())
    }

    @Test
    fun `Should reject an athlete born before the youngest birth year of the team's activity`() {
        // Given
        val activity = createActivity().apply { birthYears = listOf(2018, 2019) }
        val team = createTeam(activity = activity)
        val tooOld = createAthlete("Demasiado Velho") // born 2017
        whenever(teamRepository.findByIdWithDetails(team.id!!)).thenReturn(team)
        whenever(teamAthleteRepository.existsByIdTeamIdAndIdAthleteId(any(), any())).thenReturn(false)
        whenever(athleteRepository.findById(tooOld.id!!)).thenReturn(Optional.of(tooOld))
        stubEnrolled(tooOld)

        // When / Then
        val error = assertThrows(BadRequestException::class.java) {
            teamService.addAthletes(team.id!!, listOf(tooOld.id!!))
        }
        assertTrue(error.message!!.contains("Demasiado Velho"))
    }

    @Test
    fun `Should let an athlete play up into a team of older birth years`() {
        // Given
        val activity = createActivity().apply { birthYears = listOf(2015, 2016) }
        val team = createTeam(activity = activity)
        val playingUp = createAthlete("A Subir") // born 2017
        whenever(teamRepository.findByIdWithDetails(team.id!!)).thenReturn(team)
        whenever(teamAthleteRepository.existsByIdTeamIdAndIdAthleteId(any(), any())).thenReturn(false)
        whenever(athleteRepository.findById(playingUp.id!!)).thenReturn(Optional.of(playingUp))
        stubEnrolled(playingUp)
        whenever(teamRepository.save(any<Team>())).thenAnswer { it.arguments[0] }

        // When
        val result = teamService.addAthletes(team.id!!, listOf(playingUp.id!!))

        // Then
        assertEquals(1, result.teamAthletes.size)
    }

    @Test
    fun `Should skip already assigned athletes when adding`() {
        // Given
        val team = createTeam()
        val athlete = createAthlete()
        whenever(teamRepository.findByIdWithDetails(team.id!!)).thenReturn(team)
        whenever(teamAthleteRepository.existsByIdTeamIdAndIdAthleteId(team.id!!, athlete.id!!)).thenReturn(true)
        whenever(teamRepository.save(any<Team>())).thenAnswer { it.arguments[0] }

        // When
        val result = teamService.addAthletes(
            teamId = team.id!!,
            athleteIds = listOf(athlete.id!!),
        )

        // Then
        assertEquals(0, result.teamAthletes.size)
    }

    @Test
    fun `Should throw NotFoundException when adding non-existent athlete`() {
        // Given
        val team = createTeam()
        val unknownAthleteId = UUID.randomUUID()
        whenever(teamRepository.findByIdWithDetails(team.id!!)).thenReturn(team)
        whenever(teamAthleteRepository.existsByIdTeamIdAndIdAthleteId(team.id!!, unknownAthleteId)).thenReturn(false)
        whenever(athleteRepository.findById(unknownAthleteId)).thenReturn(Optional.empty())

        // When / Then
        assertThrows(NotFoundException::class.java) {
            teamService.addAthletes(
                teamId = team.id!!,
                athleteIds = listOf(unknownAthleteId),
            )
        }
    }

    @Test
    fun `Should remove athlete from team`() {
        // Given
        val team = createTeam()
        val athlete = createAthlete()
        val teamAthlete = TeamAthlete(
            id = TeamAthleteId(teamId = team.id!!, athleteId = athlete.id!!),
            team = team,
            athlete = athlete,
            jerseyNumber = 7,
        )
        team.teamAthletes.add(teamAthlete)
        whenever(teamRepository.findByIdWithDetails(team.id!!)).thenReturn(team)
        whenever(teamRepository.save(any<Team>())).thenAnswer { it.arguments[0] }

        // When
        teamService.removeAthlete(teamId = team.id!!, athleteId = athlete.id!!)

        // Then
        assertEquals(0, team.teamAthletes.size)
        verify(teamRepository).save(team)
    }

    @Test
    fun `Should throw NotFoundException when removing athlete not in team`() {
        // Given
        val team = createTeam()
        val unknownAthleteId = UUID.randomUUID()
        whenever(teamRepository.findByIdWithDetails(team.id!!)).thenReturn(team)

        // When / Then
        assertThrows(NotFoundException::class.java) {
            teamService.removeAthlete(teamId = team.id!!, athleteId = unknownAthleteId)
        }
    }

    @Test
    fun `Should update jersey number`() {
        // Given
        val team = createTeam()
        val athlete = createAthlete()
        val teamAthlete = TeamAthlete(
            id = TeamAthleteId(teamId = team.id!!, athleteId = athlete.id!!),
            team = team,
            athlete = athlete,
            jerseyNumber = 7,
        )
        team.teamAthletes.add(teamAthlete)
        whenever(teamRepository.findByIdWithDetails(team.id!!)).thenReturn(team)
        whenever(teamRepository.save(any<Team>())).thenAnswer { it.arguments[0] }

        // When
        val result = teamService.updateRosterEntry(
            teamId = team.id!!,
            athleteId = athlete.id!!,
            jerseyNumber = 99,
            position = PlayerPosition.PIVOT,
        )

        // Then
        assertEquals(99, result.teamAthletes[0].jerseyNumber)
        assertEquals(PlayerPosition.PIVOT, result.teamAthletes[0].position)
    }

    @Test
    fun `Should leave the position alone when the position is not being edited`() {
        // Given
        val team = createTeam()
        val athlete = createAthlete()
        team.teamAthletes.add(
            TeamAthlete(
                id = TeamAthleteId(teamId = team.id!!, athleteId = athlete.id!!),
                team = team,
                athlete = athlete,
                jerseyNumber = 7,
                position = PlayerPosition.ALA,
            ),
        )
        whenever(teamRepository.findByIdWithDetails(team.id!!)).thenReturn(team)
        whenever(teamRepository.save(any<Team>())).thenAnswer { it.arguments[0] }

        // When
        val result = teamService.updateRosterEntry(team.id!!, athlete.id!!, 9, null, editPosition = false)

        // Then
        assertEquals(9, result.teamAthletes[0].jerseyNumber)
        assertEquals(PlayerPosition.ALA, result.teamAthletes[0].position)
    }

    @Test
    fun `Should take a volleyball position for a volleyball team, but not for the Minis`() {
        // Given
        val team = createTeam(activity = createActivity(sport = "Voleibol", level = "Infantis"))
        val minis = createTeam(activity = createActivity(sport = "Voleibol", level = "Minis A"))
        val athlete = createAthlete()
        listOf(team, minis).forEach {
            it.teamAthletes.add(TeamAthlete(TeamAthleteId(it.id!!, athlete.id!!), it, athlete))
            whenever(teamRepository.findByIdWithDetails(it.id!!)).thenReturn(it)
        }
        whenever(teamRepository.save(any<Team>())).thenAnswer { it.arguments[0] }

        // When / Then
        val result = teamService.updateRosterEntry(team.id!!, athlete.id!!, null, PlayerPosition.LIBERO)
        assertEquals(PlayerPosition.LIBERO, result.teamAthletes.first().position)
        assertThrows(BadRequestException::class.java) {
            teamService.updateRosterEntry(minis.id!!, athlete.id!!, null, PlayerPosition.LIBERO)
        }
    }

    @Test
    fun `Should refuse a position of another sport`() {
        // Given
        val team = createTeam(activity = createActivity(sport = "Voleibol", level = "Infantis"))
        val athlete = createAthlete()
        team.teamAthletes.add(TeamAthlete(TeamAthleteId(team.id!!, athlete.id!!), team, athlete))
        whenever(teamRepository.findByIdWithDetails(team.id!!)).thenReturn(team)

        // When / Then
        assertThrows(BadRequestException::class.java) {
            teamService.updateRosterEntry(team.id!!, athlete.id!!, jerseyNumber = null, position = PlayerPosition.ALA)
        }
    }

    @Test
    fun `Should allow a jersey number in volleyball`() {
        // Given
        val team = createTeam(activity = createActivity(sport = "Voleibol"))
        val athlete = createAthlete()
        team.teamAthletes.add(TeamAthlete(TeamAthleteId(team.id!!, athlete.id!!), team, athlete))
        whenever(teamRepository.findByIdWithDetails(team.id!!)).thenReturn(team)
        whenever(teamRepository.save(any<Team>())).thenAnswer { it.arguments[0] }

        // When
        val result = teamService.updateRosterEntry(team.id!!, athlete.id!!, jerseyNumber = 4, position = null)

        // Then
        assertEquals(4, result.teamAthletes[0].jerseyNumber)
    }

    @Test
    fun `Should refuse a jersey number for a sport without numbered shirts`() {
        // Given
        val team = createTeam(activity = createActivity(sport = "Xadrez"))
        val athlete = createAthlete()
        team.teamAthletes.add(TeamAthlete(TeamAthleteId(team.id!!, athlete.id!!), team, athlete))
        whenever(teamRepository.findByIdWithDetails(team.id!!)).thenReturn(team)

        // When / Then
        assertThrows(BadRequestException::class.java) {
            teamService.updateRosterEntry(team.id!!, athlete.id!!, jerseyNumber = 4, position = null)
        }
    }

    @Test
    fun `Should refuse jersey numbers when adding athletes to a sport without numbered shirts`() {
        // Given
        val team = createTeam(activity = createActivity(sport = "Xadrez"))
        val athlete = createAthlete()
        whenever(teamRepository.findByIdWithDetails(team.id!!)).thenReturn(team)

        // When / Then
        assertThrows(BadRequestException::class.java) {
            teamService.addAthletes(team.id!!, listOf(athlete.id!!), mapOf(athlete.id!! to 4))
        }
    }

    @Test
    fun `Should refuse a jersey number already used on the team`() {
        // Given
        val team = createTeam()
        val first = createAthlete()
        val second = createAthlete()
        listOf(first to 7, second to 9).forEach { (athlete, number) ->
            team.teamAthletes.add(
                TeamAthlete(
                    id = TeamAthleteId(teamId = team.id!!, athleteId = athlete.id!!),
                    team = team,
                    athlete = athlete,
                    jerseyNumber = number,
                ),
            )
        }
        whenever(teamRepository.findByIdWithDetails(team.id!!)).thenReturn(team)

        // When / Then
        assertThrows(ConflictException::class.java) {
            teamService.updateRosterEntry(team.id!!, second.id!!, jerseyNumber = 7, position = null)
        }
    }

    @Test
    fun `Should clear jersey number when null`() {
        // Given
        val team = createTeam()
        val athlete = createAthlete()
        val teamAthlete = TeamAthlete(
            id = TeamAthleteId(teamId = team.id!!, athleteId = athlete.id!!),
            team = team,
            athlete = athlete,
            jerseyNumber = 7,
        )
        team.teamAthletes.add(teamAthlete)
        whenever(teamRepository.findByIdWithDetails(team.id!!)).thenReturn(team)
        whenever(teamRepository.save(any<Team>())).thenAnswer { it.arguments[0] }

        // When
        val result = teamService.updateRosterEntry(
            teamId = team.id!!,
            athleteId = athlete.id!!,
            jerseyNumber = null,
            position = null,
        )

        // Then
        assertNull(result.teamAthletes[0].jerseyNumber)
    }

    @Test
    fun `Should assign coaches to team`() {
        // Given
        val team = createTeam()
        val coach = createCoach()
        whenever(teamRepository.findByIdWithDetails(team.id!!)).thenReturn(team)
        whenever(coachRepository.findById(coach.id!!)).thenReturn(Optional.of(coach))
        whenever(teamRepository.save(any<Team>())).thenAnswer { it.arguments[0] }

        // When
        val result = teamService.assignCoaches(teamId = team.id!!, coachIds = listOf(coach.id!!))

        // Then
        assertEquals(1, result.coaches.size)
        assertEquals(coach, result.coaches.first())
    }

    @Test
    fun `Should clear coaches from team`() {
        // Given
        val coach = createCoach()
        val team = createTeam(coaches = listOf(coach))
        whenever(teamRepository.findByIdWithDetails(team.id!!)).thenReturn(team)
        whenever(teamRepository.save(any<Team>())).thenAnswer { it.arguments[0] }

        // When
        val result = teamService.assignCoaches(teamId = team.id!!, coachIds = emptyList())

        // Then
        assertEquals(0, result.coaches.size)
    }

    @Test
    fun `Should throw NotFoundException when assigning non-existent coach`() {
        // Given
        val team = createTeam()
        val unknownCoachId = UUID.randomUUID()
        whenever(teamRepository.findByIdWithDetails(team.id!!)).thenReturn(team)
        whenever(coachRepository.findById(unknownCoachId)).thenReturn(Optional.empty())

        // When / Then
        assertThrows(NotFoundException::class.java) {
            teamService.assignCoaches(teamId = team.id!!, coachIds = listOf(unknownCoachId))
        }
    }

    // --- Schedule tests ---

    @Test
    fun `Should create team with schedule`() {
        // Given
        val activity = createActivity()
        whenever(activityRepository.findByIdWithLevel(activity.id!!)).thenReturn(activity)
        whenever(teamRepository.existsByActivityIdAndName(activity.id!!, "Infantis B")).thenReturn(false)
        whenever(teamRepository.save(any<Team>())).thenAnswer { invocation ->
            val savedTeam = invocation.arguments[0] as Team
            savedTeam.id = UUID.randomUUID()
            savedTeam
        }

        val schedule = listOf(
            ScheduleSlotRequest(weekday = "MONDAY", startTime = "19:15", endTime = "20:15"),
            ScheduleSlotRequest(weekday = "WEDNESDAY", startTime = "17:15", endTime = "18:15"),
        )

        // When
        val result = teamService.createTeam(
            activityId = activity.id!!,
            name = "Infantis B",
            coachIds = null,
            schedule = schedule,
        )

        // Then
        assertNotNull(result.schedule)
        assertEquals(2, result.schedule!!.size)
        assertEquals("MONDAY", result.schedule!![0].weekday.name)
        assertEquals("19:15", result.schedule!![0].startTime)
    }

    @Test
    fun `Should update team schedule`() {
        // Given
        val activity = createActivity()
        val team = createTeam(name = "Infantis A", activity = activity)
        whenever(teamRepository.findByIdWithDetails(team.id!!)).thenReturn(team)
        whenever(teamRepository.save(any<Team>())).thenAnswer { it.arguments[0] }

        val newSchedule = listOf(
            ScheduleSlotRequest(weekday = "THURSDAY", startTime = "18:15", endTime = "19:15"),
        )

        // When
        val result = teamService.updateTeam(
            id = team.id!!,
            name = "Infantis A",
            coachIds = null,
            schedule = newSchedule,
        )

        // Then
        assertNotNull(result.schedule)
        assertEquals(1, result.schedule!!.size)
        assertEquals("THURSDAY", result.schedule!![0].weekday.name)
    }

    // --- Auto-team creation tests ---

    @Test
    fun `Should create default team when none exists`() {
        // Given
        val level = "Sub 12 Masculino"
        val activity = createActivity(level = level)
        whenever(activityRepository.findByIdWithLevel(activity.id!!)).thenReturn(activity)
        whenever(teamRepository.findByActivityIdWithDetails(activity.id!!)).thenReturn(emptyList())
        whenever(teamRepository.save(any<Team>())).thenAnswer { invocation ->
            val saved = invocation.arguments[0] as Team
            saved.id = UUID.randomUUID()
            saved
        }

        // When
        val result = teamService.getOrCreateDefaultTeam(activity.id!!)

        // Then
        assertEquals("Sub 12 Masculino", result.name)
        assertNull(result.schedule) // Inherits from activity
        verify(teamRepository).save(any<Team>())
    }

    @Test
    fun `Should find a legacy lowercased default team instead of creating a new one`() {
        // Given: team created before names were kept as written
        val activity = createActivity(level = "Sub 12 Masculino")
        val legacy = createTeam(name = "Sub 12 masculino", activity = activity)
        whenever(activityRepository.findByIdWithLevel(activity.id!!)).thenReturn(activity)
        whenever(teamRepository.findByActivityIdWithDetails(activity.id!!)).thenReturn(listOf(legacy))

        // When
        val result = teamService.getOrCreateDefaultTeam(activity.id!!)

        // Then
        assertEquals(legacy, result)
        verify(teamRepository, never()).save(any<Team>())
    }

    @Test
    fun `Should return existing default team without creating new one`() {
        // Given
        val level = "Sub 12 Masculino"
        val activity = createActivity(level = level)
        val existingTeam = createTeam(name = "Sub 12 Masculino", activity = activity)
        whenever(activityRepository.findByIdWithLevel(activity.id!!)).thenReturn(activity)
        whenever(teamRepository.findByActivityIdWithDetails(activity.id!!)).thenReturn(listOf(existingTeam))

        // When
        val result = teamService.getOrCreateDefaultTeam(activity.id!!)

        // Then
        assertEquals(existingTeam.id, result.id)
        assertEquals("Sub 12 Masculino", result.name)
    }

    @Test
    fun `Should assign athlete to default team`() {
        // Given
        val level = "TRAQUINAS"
        val activity = createActivity(level = level)
        val defaultTeam = createTeam(name = "Traquinas", activity = activity)
        val athlete = createAthlete("Beatriz Ferreira")

        whenever(activityRepository.findByIdWithLevel(activity.id!!)).thenReturn(activity)
        whenever(teamRepository.findByActivityIdWithDetails(activity.id!!)).thenReturn(listOf(defaultTeam))
        whenever(teamAthleteRepository.existsByIdTeamIdAndIdAthleteId(defaultTeam.id!!, athlete.id!!)).thenReturn(false)
        whenever(athleteRepository.findById(athlete.id!!)).thenReturn(Optional.of(athlete))
        whenever(teamRepository.save(any<Team>())).thenAnswer { it.arguments[0] }

        // When
        teamService.assignAthleteToDefaultTeam(activityId = activity.id!!, athleteId = athlete.id!!)

        // Then
        assertEquals(1, defaultTeam.teamAthletes.size)
        assertEquals(athlete.id, defaultTeam.teamAthletes[0].athlete.id)
        assertNull(defaultTeam.teamAthletes[0].jerseyNumber)
    }

    @Test
    fun `Should skip if athlete already in default team`() {
        // Given
        val level = "TRAQUINAS"
        val activity = createActivity(level = level)
        val defaultTeam = createTeam(name = "Traquinas", activity = activity)
        val athlete = createAthlete()

        whenever(activityRepository.findByIdWithLevel(activity.id!!)).thenReturn(activity)
        whenever(teamRepository.findByActivityIdWithDetails(activity.id!!)).thenReturn(listOf(defaultTeam))
        whenever(teamAthleteRepository.existsByIdTeamIdAndIdAthleteId(defaultTeam.id!!, athlete.id!!)).thenReturn(true)

        // When
        teamService.assignAthleteToDefaultTeam(activityId = activity.id!!, athleteId = athlete.id!!)

        // Then
        assertEquals(0, defaultTeam.teamAthletes.size) // Not added again
    }

    @Test
    fun `Should place the athlete in the activity's only team even when it has another name`() {
        val activity = createActivity(level = "INFANTIS")
        val onlyTeam = createTeam(name = "Infantis A", activity = activity)
        val athlete = createAthlete()
        whenever(activityRepository.findByIdWithLevel(activity.id!!)).thenReturn(activity)
        whenever(teamRepository.findByActivityIdWithDetails(activity.id!!)).thenReturn(listOf(onlyTeam))
        whenever(teamAthleteRepository.existsByIdTeamIdAndIdAthleteId(onlyTeam.id!!, athlete.id!!)).thenReturn(false)
        whenever(athleteRepository.findById(athlete.id!!)).thenReturn(Optional.of(athlete))
        whenever(teamRepository.save(any<Team>())).thenAnswer { it.arguments[0] }

        val placed = teamService.assignAthleteToDefaultTeam(activityId = activity.id!!, athleteId = athlete.id!!)

        assertTrue(placed)
        assertEquals(athlete.id, onlyTeam.teamAthletes.single().athlete.id)
    }

    @Test
    fun `Should leave the athlete unplaced when the activity has named teams and no default one`() {
        val activity = createActivity(level = "INFANTIS")
        val teamA = createTeam(name = "Infantis A", activity = activity)
        val teamB = createTeam(name = "Infantis B", activity = activity)
        val athlete = createAthlete()
        whenever(activityRepository.findByIdWithLevel(activity.id!!)).thenReturn(activity)
        whenever(teamRepository.findByActivityIdWithDetails(activity.id!!)).thenReturn(listOf(teamA, teamB))

        val placed = teamService.assignAthleteToDefaultTeam(activityId = activity.id!!, athleteId = athlete.id!!)

        assertFalse(placed)
        assertTrue(teamA.teamAthletes.isEmpty())
        assertTrue(teamB.teamAthletes.isEmpty())
        verify(teamRepository, never()).save(any<Team>())
    }

    // --- Available athletes tests ---

    private fun createEnrollment(athlete: Athlete, activity: Activity): Enrollment {
        val parent = athlete.parent
        val submission = EnrollmentSubmission(
            athlete = athlete,
            parent = parent,
            season = activity.season,
            consentCancel = true,
            consentData = true,
        )
        submission.id = UUID.randomUUID()
        val enrollment = Enrollment(
            submission = submission,
            athlete = athlete,
            activity = activity,
        )
        enrollment.id = UUID.randomUUID()
        return enrollment
    }

    @Test
    fun `Should return available athletes for sport`() {
        // Given
        val season = createSeason()
        val activity = createActivity()
        val athlete1 = createAthlete("Tomás")
        val athlete2 = createAthlete("Francisco")
        whenever(seasonRepository.findByIsActiveTrue()).thenReturn(Optional.of(season))
        whenever(enrollmentRepository.findActiveBySeasonAndSport("2026/2027", "Futsal"))
            .thenReturn(listOf(createEnrollment(athlete1, activity), createEnrollment(athlete2, activity)))
        whenever(teamRepository.findBySeasonAndSport("2026/2027", "Futsal"))
            .thenReturn(emptyList())

        // When
        val result = teamService.getAvailableAthletes(season = null, sport = "Futsal", level = null)

        // Then
        assertEquals(2, result.size)
    }

    @Test
    fun `Should exclude athletes already in teams`() {
        // Given
        val season = createSeason()
        val activity = createActivity()
        val athlete1 = createAthlete("Tomás")
        val athlete2 = createAthlete("Francisco")
        val team = createTeam(activity = activity)
        val teamAthlete = TeamAthlete(
            id = TeamAthleteId(teamId = team.id!!, athleteId = athlete1.id!!),
            team = team,
            athlete = athlete1,
            jerseyNumber = 7,
        )
        team.teamAthletes.add(teamAthlete)

        whenever(seasonRepository.findByIsActiveTrue()).thenReturn(Optional.of(season))
        whenever(enrollmentRepository.findActiveBySeasonAndSport("2026/2027", "Futsal"))
            .thenReturn(listOf(createEnrollment(athlete1, activity), createEnrollment(athlete2, activity)))
        whenever(teamRepository.findBySeasonAndSport("2026/2027", "Futsal"))
            .thenReturn(listOf(team))

        // When
        val result = teamService.getAvailableAthletes(season = null, sport = "Futsal", level = null)

        // Then
        assertEquals(1, result.size)
        assertEquals("Francisco", result[0].name)
    }

    @Test
    fun `Should filter available athletes by level`() {
        // Given
        val activity = createActivity(level = "Petizes")
        val athlete1 = createAthlete("Tomás")
        whenever(enrollmentRepository.findActiveBySeasonAndSportAndLevel("2026/2027", "Futsal", "Petizes"))
            .thenReturn(listOf(createEnrollment(athlete1, activity)))
        whenever(teamRepository.findBySeasonAndSportAndLevel("2026/2027", "Futsal", "Petizes"))
            .thenReturn(emptyList())

        // When
        val result = teamService.getAvailableAthletes(season = "2026/2027", sport = "Futsal", level = "Petizes")

        // Then
        assertEquals(1, result.size)
        assertEquals("Tomás", result[0].name)
        verify(enrollmentRepository).findActiveBySeasonAndSportAndLevel("2026/2027", "Futsal", "Petizes")
    }
}
