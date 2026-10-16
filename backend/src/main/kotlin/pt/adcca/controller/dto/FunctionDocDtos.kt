package pt.adcca.controller.dto

import jakarta.validation.constraints.NotNull
import java.time.Instant
import java.util.UUID
import pt.adcca.model.enums.FunctionDocKind

data class FunctionMomentDto(val id: String? = null, val name: String? = null)

/** A column as shown: a person (with their current functions on the team) or a vacant label. */
data class FunctionColumnResponse(
    val id: String,
    val coachId: UUID?,
    val name: String,
    val functions: List<StaffFunctionResponse>,
    val vacant: Boolean,
)

data class FunctionDocResponse(
    val kind: FunctionDocKind,
    /** Null until the document has been saved once; send it back when saving. */
    val version: Long?,
    /** True when this is one game's own version rather than the team's document. */
    val override: Boolean = false,
    val moments: List<FunctionMomentDto>,
    val columns: List<FunctionColumnResponse>,
    val cells: Map<String, Map<String, List<String>>>,
    val notes: String,
    val updatedAt: Instant?,
    val updatedByName: String?,
)

data class FunctionColumnRequest(val id: String? = null, val coachId: UUID? = null, val label: String? = null)

data class SaveFunctionDocRequest(
    val version: Long? = null,
    val moments: List<FunctionMomentDto>? = null,
    val columns: List<FunctionColumnRequest>? = null,
    val cells: Map<String, Map<String, List<String>>>? = null,
    val notes: String? = null,
)

data class CopyFunctionDocRequest(
    @field:NotNull
    val sourceTeamId: UUID? = null,
)

/** A team whose document can be copied: any team of any season the coach works with. */
data class FunctionDocSourceResponse(
    val teamId: UUID,
    val teamName: String,
    val sport: String,
    val level: String,
    val season: String,
)
