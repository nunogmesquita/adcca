package pt.adcca.service

import java.math.BigDecimal
import java.util.Optional
import java.util.UUID
import org.junit.jupiter.api.Assertions.assertEquals
import org.junit.jupiter.api.Assertions.assertThrows
import org.junit.jupiter.api.Assertions.assertTrue
import org.junit.jupiter.api.Test
import org.junit.jupiter.api.extension.ExtendWith
import org.mockito.InjectMocks
import org.mockito.Mock
import org.mockito.junit.jupiter.MockitoExtension
import org.mockito.kotlin.any
import org.mockito.kotlin.verify
import org.mockito.kotlin.whenever
import pt.adcca.error.BadRequestException
import pt.adcca.error.NotFoundException
import pt.adcca.model.Activity
import pt.adcca.model.Season
import pt.adcca.repository.ActivityRepository
import pt.adcca.repository.EnrollmentRepository
import pt.adcca.repository.SeasonRepository

@ExtendWith(MockitoExtension::class)
class SeasonServiceTest {

    @InjectMocks
    private lateinit var seasonService: SeasonService

    @Mock
    private lateinit var seasonRepository: SeasonRepository

    @Mock
    private lateinit var activityRepository: ActivityRepository

    @Mock
    private lateinit var teamService: TeamService

    @Mock
    private lateinit var enrollmentRepository: EnrollmentRepository

    @Test
    fun `Should create a new season`() {
        // Given
        whenever(seasonRepository.findByName("2027/2028")).thenReturn(Optional.empty())
        whenever(seasonRepository.save(any<Season>())).thenAnswer {
            (it.arguments[0] as Season).also { s -> s.id = UUID.randomUUID() }
        }

        // When
        val result = seasonService.createSeason(
            name = "2027/2028",
            copyFromSeason = null,
            activityIdsToCopy = null,
        )

        // Then
        assertEquals("2027/2028", result.name)
    }

    @Test
    fun `Should throw BadRequestException for invalid season format`() {
        // Given / When / Then
        assertThrows(BadRequestException::class.java) {
            seasonService.createSeason(
                name = "invalid",
                copyFromSeason = null,
                activityIdsToCopy = null,
            )
        }
    }

    @Test
    fun `Should only create the season after the latest, copying from the one before it`() {
        whenever(seasonRepository.findAll()).thenReturn(listOf(Season(name = "2026/2027"), Season(name = "2025/2026")))
        whenever(seasonRepository.findByName(any())).thenReturn(Optional.empty())

        val skipped = assertThrows(BadRequestException::class.java) {
            seasonService.createSeason(name = "2028/2029", copyFromSeason = null, activityIdsToCopy = null)
        }
        assertEquals("A nova época tem de ser 2027/2028, a seguir a 2026/2027.", skipped.message)
        assertThrows(BadRequestException::class.java) {
            seasonService.createSeason(name = "2024/2025", copyFromSeason = null, activityIdsToCopy = null)
        }
        assertThrows(BadRequestException::class.java) {
            seasonService.createSeason(name = "2027/2029", copyFromSeason = null, activityIdsToCopy = null)
        }
        val olderCopy = assertThrows(BadRequestException::class.java) {
            seasonService.createSeason(name = "2027/2028", copyFromSeason = "2025/2026", activityIdsToCopy = null)
        }
        assertEquals("Só pode copiar atividades da época anterior, 2026/2027.", olderCopy.message)
        verify(seasonRepository, org.mockito.kotlin.never()).save(any<Season>())
    }

    @Test
    fun `Should throw BadRequestException when season already exists`() {
        // Given
        whenever(seasonRepository.findByName("2026/2027"))
            .thenReturn(Optional.of(Season(name = "2026/2027")))

        // When / Then
        assertThrows(BadRequestException::class.java) {
            seasonService.createSeason(
                name = "2026/2027",
                copyFromSeason = null,
                activityIdsToCopy = null,
            )
        }
    }

    @Test
    fun `Should activate a season and deactivate others`() {
        // Given
        val seasonId = UUID.randomUUID()
        val season = Season(name = "2027/2028", isActive = false)
        season.id = seasonId
        whenever(seasonRepository.findById(seasonId)).thenReturn(Optional.of(season))
        whenever(seasonRepository.save(any<Season>())).thenAnswer { it.arguments[0] }

        // When
        val result = seasonService.activateSeason(seasonId)

        // Then
        assertTrue(result.isActive)
        verify(seasonRepository).deactivateAll()
    }

    @Test
    fun `Should throw NotFoundException when activating unknown season`() {
        // Given
        val id = UUID.randomUUID()
        whenever(seasonRepository.findById(id)).thenReturn(Optional.empty())

        // When / Then
        assertThrows(NotFoundException::class.java) {
            seasonService.activateSeason(id)
        }
    }

    @Test
    fun `Should copy activities to new season`() {
        // Given
        val activityId = UUID.randomUUID()
        val level = "Petizes"
        val activity = Activity(
            sport = "Futsal",
            level = level,
            season = "2026/2027",
            price = BigDecimal("27.00"),
            location = "Pavilhão",
            whatsappGroupLink = "https://chat.whatsapp.com/abc",
            googleCalendarLink = "https://calendar.google.com/abc",
            maxAthletes = 12,
            waitlistEnabled = true,
            birthYears = listOf(2018, 2019),
        )
        activity.id = activityId
        val copiedId = UUID.randomUUID()

        whenever(seasonRepository.findByName("2027/2028")).thenReturn(Optional.empty())
        whenever(seasonRepository.save(any<Season>())).thenAnswer {
            (it.arguments[0] as Season).also { s -> s.id = UUID.randomUUID() }
        }
        whenever(activityRepository.findAllById(listOf(activityId))).thenReturn(listOf(activity))
        whenever(activityRepository.save(any<Activity>())).thenAnswer {
            (it.arguments[0] as Activity).also { a -> a.id = copiedId }
        }

        // When
        seasonService.createSeason(
            name = "2027/2028",
            copyFromSeason = "2026/2027",
            activityIdsToCopy = listOf(activityId),
        )

        // Then: extras carried over, birth years a year on (same ages), and a default team created.
        val saved = org.mockito.kotlin.argumentCaptor<Activity>()
        verify(activityRepository).save(saved.capture())
        assertEquals("https://chat.whatsapp.com/abc", saved.firstValue.whatsappGroupLink)
        assertEquals("https://calendar.google.com/abc", saved.firstValue.googleCalendarLink)
        assertEquals(12, saved.firstValue.maxAthletes)
        assertTrue(saved.firstValue.waitlistEnabled)
        assertEquals(listOf(2019, 2020), saved.firstValue.birthYears)
        verify(teamService).getOrCreateDefaultTeam(copiedId)
    }

    // --- getAllSeasons / getActiveSeason / deleteSeason ---

    @Test
    fun `Should return all seasons ordered`() {
        val s1 = Season(name = "2025/2026").also { it.id = UUID.randomUUID() }
        val s2 = Season(name = "2026/2027").also { it.id = UUID.randomUUID(); it.isActive = true }
        whenever(seasonRepository.findAll()).thenReturn(listOf(s1, s2))

        val result = seasonService.getAllSeasons()

        assertEquals(2, result.size)
        assertEquals("2026/2027", result[0].name)
    }

    @Test
    fun `Should return active season`() {
        val season = Season(name = "2026/2027").also { it.id = UUID.randomUUID(); it.isActive = true }
        whenever(seasonRepository.findByIsActiveTrue()).thenReturn(Optional.of(season))

        val result = seasonService.getActiveSeason()

        assertEquals("2026/2027", result.name)
    }

    @Test
    fun `Should throw when no active season`() {
        whenever(seasonRepository.findByIsActiveTrue()).thenReturn(Optional.empty())

        assertThrows(NotFoundException::class.java) {
            seasonService.getActiveSeason()
        }
    }

    @Test
    fun `Should delete inactive season with no activities`() {
        val season = Season(name = "2024/2025").also { it.id = UUID.randomUUID(); it.isActive = false }
        whenever(seasonRepository.findById(season.id!!)).thenReturn(Optional.of(season))
        whenever(activityRepository.findBySeason("2024/2025")).thenReturn(emptyList())

        seasonService.deleteSeason(season.id!!)

        verify(seasonRepository).delete(season)
    }

    @Test
    fun `Should throw when deleting active season`() {
        val season = Season(name = "2026/2027").also { it.id = UUID.randomUUID(); it.isActive = true }
        whenever(seasonRepository.findById(season.id!!)).thenReturn(Optional.of(season))

        assertThrows(BadRequestException::class.java) {
            seasonService.deleteSeason(season.id!!)
        }
    }

    @Test
    fun `Should delete a season with its activities while nobody is enrolled`() {
        val season = Season(name = "2027/2028").also { it.id = UUID.randomUUID(); it.isActive = false }
        whenever(seasonRepository.findById(season.id!!)).thenReturn(Optional.of(season))
        val activity = Activity(sport = "Futsal", level = "Petizes", season = "2027/2028", price = BigDecimal("30"), location = "X")
            .also { it.id = UUID.randomUUID() }
        whenever(activityRepository.findBySeason("2027/2028")).thenReturn(listOf(activity))
        whenever(enrollmentRepository.findByActivityId(activity.id!!)).thenReturn(emptyList())

        seasonService.deleteSeason(season.id!!)

        verify(activityRepository).deleteAll(listOf(activity))
        verify(seasonRepository).delete(season)
    }

    @Test
    fun `Should keep a season whose activities have enrollments`() {
        val season = Season(name = "2024/2025").also { it.id = UUID.randomUUID(); it.isActive = false }
        whenever(seasonRepository.findById(season.id!!)).thenReturn(Optional.of(season))
        val activity = Activity(sport = "Futsal", level = "Petizes", season = "2024/2025", price = BigDecimal("30"), location = "X")
            .also { it.id = UUID.randomUUID() }
        whenever(activityRepository.findBySeason("2024/2025")).thenReturn(listOf(activity))
        whenever(enrollmentRepository.findByActivityId(activity.id!!))
            .thenReturn(listOf(org.mockito.kotlin.mock(), org.mockito.kotlin.mock()))

        val error = assertThrows(BadRequestException::class.java) {
            seasonService.deleteSeason(season.id!!)
        }
        assertEquals("Não é possível eliminar a época 2024/2025: tem 2 inscrição(ões).", error.message)
        verify(seasonRepository, org.mockito.kotlin.never()).delete(any())
    }

    @Test
    fun `Should throw when deleting non-existent season`() {
        val id = UUID.randomUUID()
        whenever(seasonRepository.findById(id)).thenReturn(Optional.empty())

        assertThrows(NotFoundException::class.java) {
            seasonService.deleteSeason(id)
        }
    }
}
