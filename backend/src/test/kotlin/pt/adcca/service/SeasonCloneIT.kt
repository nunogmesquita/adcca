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
        // A real season name (2010/2011 to 2098/2099), as the birth-year shift reads its years.
        val fromSeason = "20${suffix % 89 + 10}/20${suffix % 89 + 11}"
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
            ),
        )

        // Outside fromSeason's 2010–2099 range, so the clone target never collides with the source.
        val newSeasonName = "2100/2101"
        seasonRepository.findByName(newSeasonName).ifPresent { seasonRepository.delete(it) }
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

        val teams = teamRepository.findByActivityIdWithDetails(copied.id!!)
        assertTrue(teams.any { it.name == "Petizes$suffix".lowercase().replaceFirstChar { c -> c.uppercase() } })
    }
}
