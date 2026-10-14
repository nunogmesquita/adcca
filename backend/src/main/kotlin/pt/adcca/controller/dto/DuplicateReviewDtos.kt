package pt.adcca.controller.dto

import jakarta.validation.constraints.NotBlank

/** Admin request to reassign an enrollment (and its team seat) to another existing athlete. */
data class ReassignEnrollmentRequest(
    @field:NotBlank
    val targetAthleteId: String,
)

/** A pending suspected-duplicate athlete pair surfaced to the admin. */
data class DuplicateReviewResponse(
    val id: String,
    val newAthleteId: String,
    val newAthleteName: String,
    val matchedAthleteId: String,
    val matchedAthleteName: String,
    /** CONFIDENT (shared CC/NISS/NIF/health number) or NEAR_MISS (first+last name and birth date). */
    val matchType: String,
    val createdAt: String?,
)
