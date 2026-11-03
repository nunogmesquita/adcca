package pt.adcca.controller.dto

import java.util.UUID

data class GamePlanMoveRequest(
    val moveId: UUID? = null,
    val note: String? = null,
)

data class SaveGamePlanRequest(
    /** The version being edited; refused when someone saved a newer one. */
    val version: Long? = null,
    val opponentNote: String? = null,
    val moves: List<GamePlanMoveRequest>? = null,
)

data class GamePlanMoveResponse(
    val move: MoveSummaryResponse,
    val note: String?,
    /** The caderno chapter that shows the move, when one does. */
    val chapter: String?,
)

data class GamePlanResponse(
    /** False while nothing was saved for this game. */
    val exists: Boolean,
    val version: Long?,
    val opponentNote: String?,
    /** True from kickoff: the moves no longer follow changes in the library. */
    val kickedOff: Boolean,
    val moves: List<GamePlanMoveResponse>,
)
