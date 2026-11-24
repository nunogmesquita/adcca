package pt.adcca.service

import java.time.LocalDate
import org.junit.jupiter.api.Test
import org.junit.jupiter.api.extension.ExtendWith
import org.mockito.InjectMocks
import org.mockito.Mock
import org.mockito.junit.jupiter.MockitoExtension
import org.mockito.kotlin.doThrow
import org.mockito.kotlin.eq
import org.mockito.kotlin.never
import org.mockito.kotlin.verify
import org.mockito.kotlin.whenever
import pt.adcca.error.NotFoundException
import pt.adcca.model.AssociationSettings
import pt.adcca.model.Athlete
import pt.adcca.model.Parent
import pt.adcca.model.Season
import pt.adcca.model.enums.Gender
import pt.adcca.model.enums.ParentRelation
import pt.adcca.repository.AthleteRepository

@ExtendWith(MockitoExtension::class)
class BirthdaySchedulerTest {

    @InjectMocks
    private lateinit var scheduler: BirthdayScheduler

    @Mock
    private lateinit var settingsService: SettingsService

    @Mock
    private lateinit var seasonService: SeasonService

    @Mock
    private lateinit var athleteRepository: AthleteRepository

    @Mock
    private lateinit var emailService: EmailService

    @Test
    fun `skips when birthday emails are disabled`() {
        settingsWithBirthdayEmail(enabled = false)

        scheduler.runForDate(TODAY)

        verify(seasonService, never()).getActiveSeason()
        verify(athleteRepository, never()).findBirthdayAthletesWithActiveEnrollment(8, 4, SEASON)
    }

    @Test
    fun `sends birthday emails to athletes with active season enrollment`() {
        settingsWithBirthdayEmail(enabled = true)
        val athlete = createAthlete("Tomás")
        whenever(seasonService.getActiveSeason()).thenReturn(Season(name = SEASON, isActive = true))
        whenever(athleteRepository.findBirthdayAthletesWithActiveEnrollment(8, 4, SEASON))
            .thenReturn(listOf(athlete))

        scheduler.runForDate(TODAY)

        verify(emailService).sendBirthdayEmail(eq(athlete), eq(TODAY))
    }

    @Test
    fun `greets a 29 February birthday on 28 February in a common year`() {
        val leapling = createAthlete("Rita")
        settingsWithBirthdayEmail(enabled = true)
        whenever(seasonService.getActiveSeason()).thenReturn(Season(name = SEASON, isActive = true))
        whenever(athleteRepository.findBirthdayAthletesWithActiveEnrollment(2, 28, SEASON)).thenReturn(emptyList())
        whenever(athleteRepository.findBirthdayAthletesWithActiveEnrollment(2, 29, SEASON)).thenReturn(listOf(leapling))

        scheduler.runForDate(LocalDate.of(2027, 2, 28))

        verify(emailService).sendBirthdayEmail(leapling, LocalDate.of(2027, 2, 28))
    }

    @Test
    fun `skips when there is no active season`() {
        settingsWithBirthdayEmail(enabled = true)
        whenever(seasonService.getActiveSeason()).thenThrow(NotFoundException("No active season"))

        scheduler.runForDate(TODAY)

        verify(athleteRepository, never()).findBirthdayAthletesWithActiveEnrollment(8, 4, SEASON)
    }

    @Test
    fun `continues sending emails when one athlete fails`() {
        settingsWithBirthdayEmail(enabled = true)
        val firstAthlete = createAthlete("Tomás")
        val secondAthlete = createAthlete("Joana")
        whenever(seasonService.getActiveSeason()).thenReturn(Season(name = SEASON, isActive = true))
        whenever(athleteRepository.findBirthdayAthletesWithActiveEnrollment(8, 4, SEASON))
            .thenReturn(listOf(firstAthlete, secondAthlete))
        doThrow(RuntimeException("SES unavailable"))
            .whenever(emailService)
            .sendBirthdayEmail(firstAthlete, TODAY)

        scheduler.runForDate(TODAY)

        verify(emailService).sendBirthdayEmail(secondAthlete, TODAY)
    }

    private fun settingsWithBirthdayEmail(enabled: Boolean) {
        whenever(settingsService.getSettings()).thenReturn(AssociationSettings(birthdayEmailEnabled = enabled))
    }

    private fun createAthlete(name: String): Athlete {
        val parent = Parent(
            name = "$name parent",
            email = "${name.lowercase()}@example.com",
            relation = ParentRelation.MAE,
        )
        return Athlete(
            name = name,
            birthDate = LocalDate.of(2014, 8, 4),
            gender = Gender.M,
            parent = parent,
        )
    }

    private companion object {
        val TODAY: LocalDate = LocalDate.of(2026, 8, 4)
        const val SEASON = "2026/2027"
    }
}
