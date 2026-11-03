package pt.adcca.controller.dto

import java.util.UUID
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
)

/** Another caderno this coach can start from: last season's, or another team's. */
data class PlaybookSourceResponse(
    val teamId: UUID,
    val teamName: String,
    val season: String,
    val chapters: Int,
    val moves: Int,
)
