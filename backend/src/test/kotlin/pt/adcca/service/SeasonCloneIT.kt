package pt.adcca.service

import java.math.BigDecimal
import org.junit.jupiter.api.Assertions.assertEquals
import org.junit.jupiter.api.Assertions.assertTrue
import org.junit.jupiter.api.Test
import org.springframework.beans.factory.annotation.Autowired
import pt.adcca.IntegrationTestBase
import pt.adcca.model.Activity
import pt.adcca.model.EquipmentKitGroup
import pt.adcca.model.Season
import pt.adcca.repository.ActivityRepository
import pt.adcca.repository.EquipmentKitGroupRepository
import pt.adcca.repository.SeasonRepository
import pt.adcca.repository.TeamRepository

/**
 * Verifies the season-clone bug fix: copied activities carry WhatsApp/capacity config and each
 * gets a default team (mirroring createActivity), rather than starting bare.
 */
class SeasonCloneIT : IntegrationTestBase() {

    @Autowired private lateinit var seasonService: SeasonService
    @Autowired private lateinit var seasonRepository: SeasonRepository
    @Autowired private lateinit var activityRepository: ActivityRepository
    @Autowired private lateinit var teamRepository: TeamRepository
    @Autowired private lateinit var kitGroupRepository: EquipmentKitGroupRepository

    @Test
    fun `cloning a season carries extras and creates a default team per activity`() {
        val suffix = System.nanoTime()
        // Seasons can only be created one after the latest, so build on whatever the shared
        // test database already holds: the source is the next season, the clone the one after.
        val fromYear = seasonRepository.findAll()
            .mapNotNull { runCatching { CalendarRules.seasonStartYear(it.name) }.getOrNull() }
            .maxOrNull()?.plus(1) ?: 2026
        val fromSeason = "$fromYear/${fromYear + 1}"
        seasonRepository.saveAndFlush(Season(name = fromSeason))
        val source = activityRepository.saveAndFlush(
            Activity(
                sport = "Futsal",
                level = "Petizes$suffix",
                season = fromSeason,
                price = BigDecimal("27.00"),
                location = "Pavilhão",
                whatsappGroupLink = "https://chat.whatsapp.com/xyz",
                googleCalendarLink = "https://calendar.google.com/xyz",
                maxAthletes = 10,
                waitlistEnabled = true,
                kit = kitGroupRepository.save(EquipmentKitGroup("Clone kit $suffix", BigDecimal("30.00"))),
                birthYears = listOf(2015, 2016),
            ),
        )

        val newSeasonName = "${fromYear + 1}/${fromYear + 2}"
        seasonService.createSeason(
            name = newSeasonName,
            copyFromSeason = fromSeason,
            activityIdsToCopy = listOf(source.id!!),
        )

        val copied = activityRepository.findBySeasonAndSportAndLevel(newSeasonName, "Futsal", "Petizes$suffix").first()
        assertEquals("https://chat.whatsapp.com/xyz", copied.whatsappGroupLink)
        assertEquals("https://calendar.google.com/xyz", copied.googleCalendarLink)
        assertEquals(10, copied.maxAthletes)
        assertTrue(copied.waitlistEnabled)
        assertEquals("Clone kit $suffix", copied.kit?.name)
        assertEquals(listOf(2016, 2017), copied.birthYears)

        val teams = teamRepository.findByActivityIdWithDetails(copied.id!!)
        assertTrue(teams.any { it.name == "Petizes$suffix".lowercase().replaceFirstChar { c -> c.uppercase() } })

        // Copied too early: nobody is enrolled yet, so the season goes with its activities and teams.
        seasonService.deleteSeason(seasonRepository.findByName(newSeasonName).get().id!!)
        assertTrue(seasonRepository.findByName(newSeasonName).isEmpty)
        assertTrue(activityRepository.findBySeason(newSeasonName).isEmpty())
        assertTrue(teamRepository.findByActivityIdWithDetails(copied.id!!).isEmpty())
    }
}
