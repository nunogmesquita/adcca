package pt.adcca.controller.dto

import jakarta.validation.constraints.NotBlank
import jakarta.validation.constraints.Pattern
import jakarta.validation.constraints.Size
import java.util.UUID
import pt.adcca.model.CoachKind
import pt.adcca.model.enums.StaffFunction

// --- Responses ---

data class StaffFunctionResponse(
    val function: StaffFunction,
    /** Only for OUTRO. */
    val label: String?,
)

data class TeamStaffMemberResponse(
    val coachId: UUID,
    val name: String,
    val kind: CoachKind,
    val phone: String?,
    val photoUrl: String?,
    val functions: List<StaffFunctionResponse>,
    /** For STAFF, the only functions they can be given; empty for a COACH, who is free. */
    val roles: List<StaffFunctionResponse> = emptyList(),
)

/** A person who could be added to a team's staff. */
data class StaffCandidateResponse(
    val coachId: UUID,
    val name: String,
    val kind: CoachKind,
    /** For STAFF, the functions they can be given here. */
    val roles: List<StaffFunctionResponse> = emptyList(),
)

// --- Requests ---

data class StaffFunctionRequest(
    val function: StaffFunction? = null,
    @field:Size(max = 60)
    val label: String? = null,
)

data class SetStaffFunctionsRequest(
    val functions: List<StaffFunctionRequest>? = null,
)

data class AddStaffMemberRequest(
    val coachId: UUID? = null,
    val functions: List<StaffFunctionRequest>? = null,
)

data class CreateStaffPersonRequest(
    @field:NotBlank
    @field:Size(max = 255)
    val fullName: String? = null,

    @field:Pattern(regexp = "^$|^9\\d{8}$", message = pt.adcca.error.Messages.PHONE_INVALID)
    val phone: String? = null,

    val functions: List<StaffFunctionRequest>? = null,
)
