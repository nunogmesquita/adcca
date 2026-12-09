package pt.adcca.service

import java.util.UUID
import org.junit.jupiter.api.Assertions.assertEquals
import org.junit.jupiter.api.Test
import pt.adcca.controller.dto.CompetitionTableResponse
import pt.adcca.model.GameDetails
import pt.adcca.model.enums.GameStatus
import pt.adcca.model.enums.HomeAway

class CompetitionTableTest {

    private fun game(
        goalsFor: Int?,
        goalsAgainst: Int?,
        status: GameStatus = GameStatus.SCHEDULED,
        official: Boolean = true,
    ) = GameDetails(UUID.randomUUID(), HomeAway.HOME, "Adversário").apply {
        this.goalsFor = goalsFor
        this.goalsAgainst = goalsAgainst
        this.status = status
        this.official = official
    }

    @Test
    fun `counts official games that went ahead and have a result, by the full-time score`() {
        val table = CoachCompetitionService.tableOf(
            listOf(
                game(3, 1),
                game(2, 2),
                game(0, 4),
                game(null, null),
                game(5, 0, status = GameStatus.CANCELLED),
                game(1, 0, status = GameStatus.POSTPONED),
                game(9, 0, official = false),
            ),
        )

        assertEquals(CompetitionTableResponse(played = 3, wins = 1, draws = 1, losses = 1, goalsFor = 5, goalsAgainst = 7), table)
    }
}
