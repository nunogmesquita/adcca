package pt.adcca.controller.dto

import jakarta.validation.constraints.NotNull
import java.time.LocalDate
import pt.adcca.model.enums.IdDocumentType

/**
 * Public duplicate-check request from the enrollment form. Carries only the identity-bearing
 * fields needed for matching. All ID fields optional; the parent may have entered none yet. The
 * name is optional too, for a form that matches on the NIF and birth date only (Férias Desportivas).
 */
data class AthleteMatchRequest(
    val name: String? = null,

    @field:NotNull
    val birthDate: LocalDate,

    val nif: String? = null,
    val cc: String? = null,
    val idDocumentType: IdDocumentType? = null,
)

/**
 * Public duplicate-check response. Deliberately leaks NO identity data (this endpoint is
 * unauthenticated): only the match tier and two routing booleans. Never echoes the matched
 * athlete's name, ids, or birth date.
 *
 * @property tier CONFIDENT (redirect), NEAR_MISS (advisory only, not surfaced to parent), NONE
 * @property hasPriorEnrollment whether the matched athlete has any past enrollment (renewal-eligible)
 * @property alreadyEnrolledThisSeason whether the matched athlete is already active this season
 */
data class AthleteMatchResponse(
    val tier: String,
    val hasPriorEnrollment: Boolean = false,
    val alreadyEnrolledThisSeason: Boolean = false,
) {
    companion object {
        fun none() = AthleteMatchResponse(tier = "NONE")
    }
}
