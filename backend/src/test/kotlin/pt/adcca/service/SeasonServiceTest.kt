package pt.adcca.service

import org.junit.jupiter.api.Assertions.assertEquals
import org.junit.jupiter.api.Assertions.assertThrows
import org.junit.jupiter.api.Assertions.assertTrue
import org.junit.jupiter.api.Test
import org.mockito.kotlin.any
import org.mockito.kotlin.verify
import org.mockito.kotlin.whenever
import pt.adcca.error.BadRequestException
import pt.adcca.error.NotFoundException
import pt.adcca.model.Activity
import pt.adcca.model.Season
import pt.adcca.repository.ActivityRepository
import pt.adcca.repository.GoogleCalendarEditorRepository
import pt.adcca.repository.SeasonRepository
import java.math.BigDecimal
import java.util.Optional
import java.util.UUID
import org.junit.jupiter.api.extension.ExtendWith
import org.mockito.InjectMocks
import org.mockito.Mock
import org.mockito.junit.jupiter.MockitoExtension

@ExtendWith(MockitoExtension::class)
class SeasonServiceTest {

    @InjectMocks
    private lateinit var seasonService: SeasonService

    @Mock
    private lateinit var seasonRepository: SeasonRepository

    @Mock
    private lateinit var activityRepository: ActivityRepository

    @Mock
    private lateinit var googleCalendarService: GoogleCalendarService

    @Mock
    private lateinit var googleCalendarEditorRepository: GoogleCalendarEditorRepository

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
        )
        activity.id = activityId

        whenever(seasonRepository.findByName("2027/2028")).thenReturn(Optional.empty())
        whenever(seasonRepository.save(any<Season>())).thenAnswer {
            (it.arguments[0] as Season).also { s -> s.id = UUID.randomUUID() }
        }
        whenever(activityRepository.findAllById(listOf(activityId))).thenReturn(listOf(activity))
        whenever(activityRepository.save(any<Activity>())).thenAnswer {
            (it.arguments[0] as Activity).also { a -> a.id = UUID.randomUUID() }
        }

        // When
        seasonService.createSeason(
            name = "2027/2028",
            copyFromSeason = "2026/2027",
            activityIdsToCopy = listOf(activityId),
        )

        // Then
        verify(activityRepository).save(any<Activity>())
    }

    // --- activateSeason + Google Calendar ---

    @Test
    fun `activateSeason creates season calendar when googleCalendarId is null`() {
        // Given
        val seasonId = UUID.randomUUID()
        val season = Season(name = "2026/2027").apply { id = seasonId }
        whenever(seasonRepository.findById(seasonId)).thenReturn(Optional.of(season))
        whenever(seasonRepository.save(any<Season>())).thenAnswer { it.arguments[0] }
        whenever(googleCalendarService.createCalendar("ADCCA - 2026/2027")).thenReturn("season-cal-id")
        whenever(googleCalendarEditorRepository.findAll()).thenReturn(
            listOf(pt.adcca.model.GoogleCalendarEditor(email = "editor@adcca.pt")),
        )

        // When
        val result = seasonService.activateSeason(seasonId)

        // Then
        assertTrue(result.isActive)
        assertEquals("season-cal-id", result.googleCalendarId)
        verify(googleCalendarService).createCalendar("ADCCA - 2026/2027")
        verify(googleCalendarService).shareWithWriter("season-cal-id", "editor@adcca.pt")
    }

    @Test
    fun `activateSeason skips calendar creation when googleCalendarId already set`() {
        // Given
        val seasonId = UUID.randomUUID()
        val season = Season(name = "2026/2027").apply {
            id = seasonId
            googleCalendarId = "existing-cal-id"
        }
        whenever(seasonRepository.findById(seasonId)).thenReturn(Optional.of(season))
        whenever(seasonRepository.save(any<Season>())).thenAnswer { it.arguments[0] }

        // When
        val result = seasonService.activateSeason(seasonId)

        // Then
        assertTrue(result.isActive)
        assertEquals("existing-cal-id", result.googleCalendarId)
        verify(googleCalendarService, org.mockito.kotlin.never()).createCalendar(any())
    }

    @Test
    fun `activateSeason handles calendar creation failure gracefully`() {
        // Given
        val seasonId = UUID.randomUUID()
        val season = Season(name = "2026/2027").apply { id = seasonId }
        whenever(seasonRepository.findById(seasonId)).thenReturn(Optional.of(season))
        whenever(seasonRepository.save(any<Season>())).thenAnswer { it.arguments[0] }
        whenever(googleCalendarService.createCalendar("ADCCA - 2026/2027")).thenReturn(null)

        // When
        val result = seasonService.activateSeason(seasonId)

        // Then
        assertTrue(result.isActive)
        assertEquals(null, result.googleCalendarId)
        verify(googleCalendarService, org.mockito.kotlin.never()).shareWithWriter(any(), any())
    }
}
