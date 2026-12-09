package pt.adcca.controller.dto

import pt.adcca.model.PlaybookChapter

data class SavePlaybookRequest(
    /** The version being edited; refused when someone saved a newer one. */
    val version: Long? = null,
    val title: String? = null,
    val chapters: List<PlaybookChapter>? = null,
)

data class PlaybookChapterResponse(
    val id: String,
    val title: String,
    val subtitle: String?,
    val principles: List<String>,
    val body: String?,
    val moves: List<MoveSummaryResponse>,
)

data class PlaybookResponse(
    /** False while the team has saved nothing and this is the suggested start. */
    val exists: Boolean,
    val version: Long?,
    val teamName: String,
    val season: String,
    val title: String,
    val chapters: List<PlaybookChapterResponse>,
    /** After an import: the moves the other team's caderno showed that are no longer in the library. */
    val droppedMoves: Int = 0,
)
