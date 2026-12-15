package pt.adcca.controller.dto

import jakarta.validation.constraints.NotNull
import java.util.UUID
import pt.adcca.model.enums.IdDocumentType

/** Which of the two records a conflicting field is taken from. */
enum class MergeChoice { KEEP, OTHER }

data class MergeParentView(val id: String, val name: String, val email: String)

/** One athlete of a suspected-duplicate pair, as shown when deciding how to merge them. */
data class MergeAthleteView(
    val id: String,
    val name: String,
    val birthDate: String,
    val schoolYear: String?,
    val cc: String?,
    val idDocumentType: IdDocumentType = IdDocumentType.CITIZEN_CARD,
    val ccValidity: String?,
    val nif: String?,
    val address: String?,
    val zipCode: String?,
    val city: String?,
    val phone: String?,
    val height: Int?,
    val weight: Int?,
    val feeOverride: String?,
    val parent: MergeParentView,
    val enrollmentCount: Int,
)

data class MergePreviewResponse(
    val first: MergeAthleteView,
    val second: MergeAthleteView,
    /** Fields both records fill with different values: the admin picks one. */
    val conflicts: List<String>,
)

data class MergeAthletesRequest(
    @field:NotNull
    val keepAthleteId: UUID,

    /** Choice per conflicting field (see [MergePreviewResponse.conflicts]); missing ones keep the kept record's. */
    val fieldChoices: Map<String, MergeChoice> = emptyMap(),

    /** The parent the merged athlete ends up with: either record's parent. */
    @field:NotNull
    val parentId: UUID,
)
