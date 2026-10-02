package pt.adcca.controller.dto

import jakarta.validation.constraints.NotBlank
import jakarta.validation.constraints.NotNull
import java.time.LocalDate

/**
 * Public duplicate-check request from the enrollment form. Carries only the identity-bearing
 * fields needed for matching. All ID fields optional; the parent may have entered none yet.
 */
data class AthleteMatchRequest(
    @field:NotBlank
    val name: String,

    @field:NotNull
    val birthDate: LocalDate,

    val nif: String? = null,
    val cc: String? = null,
    val niss: String? = null,
    val healthNumber: String? = null,
)

/**
 * Public duplicate-check response. Deliberately leaks NO identity data (this endpoint is
 * unauthenticated): only the match tier, an opaque athlete id used solely for the redirect, and
 * two routing booleans. Never echoes the matched athlete's name, ids, or birth date.
 *
 * @property tier CONFIDENT (redirect), NEAR_MISS (advisory only, not surfaced to parent), NONE
 * @property athleteId opaque id of the matched athlete, only present for a CONFIDENT match
 * @property hasPriorEnrollment whether the matched athlete has any past enrollment (renewal-eligible)
 * @property alreadyEnrolledThisSeason whether the matched athlete is already active this season
 */
data class AthleteMatchResponse(
    val tier: String,
    val athleteId: String? = null,
    val hasPriorEnrollment: Boolean = false,
    val alreadyEnrolledThisSeason: Boolean = false,
) {
    companion object {
        fun none() = AthleteMatchResponse(tier = "NONE")
    }
}
