package pt.adcca.controller.dto

import jakarta.validation.Valid
import jakarta.validation.constraints.Size
import java.util.UUID

/** A Futsal or Voleibol team the admin can load games for. */
data class GameTeamResponse(
    val id: UUID,
    val name: String,
    val sport: String,
    val level: String,
    val coaches: List<String>,
)

data class AdminGameResponse(
    val teamId: UUID,
    val teamName: String,
    val sport: String,
    val level: String,
    val event: TeamEventResponse,
)

/** Several games typed at once in the season grid; all are saved or none. */
data class BulkGamesRequest(
    @field:Valid
    @field:Size(min = 1, max = 60)
    val games: List<TeamEventRequest> = emptyList(),
)

/** What deleting a game also deletes, so the screen can ask for a typed confirmation. */
data class GameAtStakeResponse(
    val calledUp: Int,
    val liveEvents: Long,
    val efforts: Long,
    val media: Long,
) {
    val any: Boolean get() = calledUp > 0 || liveEvents > 0 || efforts > 0 || media > 0
}
