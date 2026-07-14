package pt.adcca.service

import org.junit.jupiter.api.Assertions.assertEquals
import org.junit.jupiter.api.Assertions.assertThrows
import org.junit.jupiter.api.Assertions.assertTrue
import org.junit.jupiter.api.Test
import org.mockito.kotlin.any
import org.mockito.kotlin.mock
import org.mockito.kotlin.verify
import org.mockito.kotlin.whenever
import pt.adcca.error.BadRequestException
import pt.adcca.error.NotFoundException
import pt.adcca.model.Activity
import pt.adcca.model.Level
import pt.adcca.model.Season
import pt.adcca.model.enums.Location
import pt.adcca.model.enums.Sport
import pt.adcca.repository.ActivityRepository
import pt.adcca.repository.SeasonRepository
import java.math.BigDecimal
import java.util.Optional
import java.util.UUID

class SeasonServiceTest {

    private val seasonRepository: SeasonRepository = mock()
    private val activityRepository: ActivityRepository = mock()

    private val service = SeasonService(
        seasonRepository = seasonRepository,
        activityRepository = activityRepository,
    )

    @Test
    fun `Should create a new season`() {
        // Given
        whenever(seasonRepository.findByName("2027/2028")).thenReturn(Optional.empty())
        whenever(seasonRepository.save(any<Season>())).thenAnswer {
            (it.arguments[0] as Season).also { s -> s.id = UUID.randomUUID() }
        }

        // When
        val result = service.createSeason(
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
            service.createSeason(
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
            service.createSeason(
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
        val result = service.activateSeason(seasonId)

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
            service.activateSeason(id)
        }
    }

    @Test
    fun `Should copy activities to new season`() {
        // Given
        val activityId = UUID.randomUUID()
        val level = Level(sport = Sport.FUTSAL, name = "Petizes", groupKey = "Petizes", displayOrder = 1)
        val activity = Activity(
            code = "FUT1",
            sport = Sport.FUTSAL,
            level = level,
            season = "2026/2027",
            price = BigDecimal("27.00"),
            location = Location.PAVILHAO,
        )
        activity.id = activityId

        whenever(seasonRepository.findByName("2027/2028")).thenReturn(Optional.empty())
        whenever(seasonRepository.save(any<Season>())).thenAnswer {
            (it.arguments[0] as Season).also { s -> s.id = UUID.randomUUID() }
        }
        whenever(activityRepository.findAllById(listOf(activityId))).thenReturn(listOf(activity))
        whenever(activityRepository.findBySeason("2027/2028")).thenReturn(emptyList())
        whenever(activityRepository.save(any<Activity>())).thenAnswer {
            (it.arguments[0] as Activity).also { a -> a.id = UUID.randomUUID() }
        }

        // When
        service.createSeason(
            name = "2027/2028",
            copyFromSeason = "2026/2027",
            activityIdsToCopy = listOf(activityId),
        )

        // Then
        verify(activityRepository).save(any<Activity>())
    }
}
