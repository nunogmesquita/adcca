package pt.adcca.service

import org.junit.jupiter.api.Assertions.assertEquals
import org.junit.jupiter.api.Assertions.assertThrows
import org.junit.jupiter.api.Test
import org.mockito.kotlin.mock
import org.mockito.kotlin.whenever
import pt.adcca.error.NotFoundException
import pt.adcca.model.Activity
import pt.adcca.model.Level
import pt.adcca.model.enums.Location
import pt.adcca.model.enums.Program
import pt.adcca.model.enums.Sport
import pt.adcca.repository.ActivityRepository
import pt.adcca.repository.AthleteRepository
import pt.adcca.repository.ParentRepository
import pt.adcca.repository.CoachRepository
import pt.adcca.repository.EnrollmentRepository
import pt.adcca.repository.EnrollmentSubmissionRepository
import pt.adcca.repository.LevelRepository
import pt.adcca.repository.SeasonRepository
import java.math.BigDecimal
import java.util.UUID

class ActivityServiceTest {

    private val activityRepository: ActivityRepository = mock()
    private val enrollmentSubmissionRepository: EnrollmentSubmissionRepository = mock()
    private val enrollmentRepository: EnrollmentRepository = mock()
    private val levelRepository: LevelRepository = mock()
    private val seasonRepository: SeasonRepository = mock()
    private val coachRepository: CoachRepository = mock()
    private val parentRepository: ParentRepository = mock()
    private val athleteRepository: AthleteRepository = mock()

    private val service = ActivityService(
        activityRepository = activityRepository,
        enrollmentSubmissionRepository = enrollmentSubmissionRepository,
        enrollmentRepository = enrollmentRepository,
        levelRepository = levelRepository,
        seasonRepository = seasonRepository,
        coachRepository = coachRepository,
        parentRepository = parentRepository,
        athleteRepository = athleteRepository,
    )

    private fun createActivity(id: UUID, code: String, sport: Sport, levelName: String): Activity {
        val level = Level(sport = sport, name = levelName, groupKey = levelName.uppercase(), displayOrder = 1)
        val activity = Activity(
            code = code,
            sport = sport,
            level = level,
            season = "2026/2027",
            price = BigDecimal("27.00"),
            location = Location.PAVILHAO,
        )
        activity.id = id
        return activity
    }

    @Test
    fun `Should return activities by season`() {
        // Given
        val activities = listOf(
            createActivity(UUID.randomUUID(), "FUT1", Sport.FUTSAL, "Petizes"),
            createActivity(UUID.randomUUID(), "VOL1", Sport.VOLEIBOL, "Minis A"),
        )
        whenever(activityRepository.findBySeason("2026/2027")).thenReturn(activities)

        // When
        val result = service.getActivitiesBySeason("2026/2027")

        // Then
        assertEquals(2, result.size)
        assertEquals("FUT1", result[0].code)
        assertEquals("VOL1", result[1].code)
    }

    @Test
    fun `Should return empty list for unknown season`() {
        // Given
        whenever(activityRepository.findBySeason("2030/2031")).thenReturn(emptyList())

        // When
        val result = service.getActivitiesBySeason("2030/2031")

        // Then
        assertEquals(0, result.size)
    }

    @Test
    fun `Should return activity by ID`() {
        // Given
        val id = UUID.randomUUID()
        val activity = createActivity(id, "FUT1", Sport.FUTSAL, "Petizes")
        whenever(activityRepository.findByIdWithLevel(id)).thenReturn(activity)

        // When
        val result = service.getActivityById(id)

        // Then
        assertEquals("FUT1", result.code)
        assertEquals(Sport.FUTSAL, result.sport)
    }

    @Test
    fun `Should throw NotFoundException for unknown activity ID`() {
        // Given
        val id = UUID.randomUUID()
        whenever(activityRepository.findByIdWithLevel(id)).thenReturn(null)

        // When / Then
        assertThrows(NotFoundException::class.java) {
            service.getActivityById(id)
        }
    }

    @Test
    fun `Should generate activity code with next available number`() {
        // Given
        val existingActivity = createActivity(UUID.randomUUID(), "FUT1", Sport.FUTSAL, "Petizes")
        whenever(activityRepository.findBySeason("2026/2027")).thenReturn(listOf(existingActivity))

        // When
        val code = service.generateActivityCode(
            sport = Sport.FUTSAL,
            program = Program.REGULAR,
            season = "2026/2027",
        )

        // Then
        assertEquals("FUT2", code)
    }

    @Test
    fun `Should generate Hoopi activity code with H- prefix`() {
        // Given
        whenever(activityRepository.findBySeason("2026/2027")).thenReturn(emptyList())

        // When
        val code = service.generateActivityCode(
            sport = Sport.PATINAGEM,
            program = Program.HOOPI,
            season = "2026/2027",
        )

        // Then
        assertEquals("H-PAT1", code)
    }
}
