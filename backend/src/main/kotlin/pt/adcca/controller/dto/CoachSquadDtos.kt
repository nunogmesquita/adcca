package pt.adcca.controller.dto

import jakarta.validation.constraints.NotNull
import jakarta.validation.constraints.Size
import java.time.Instant
import java.time.LocalDate
import java.util.UUID
import pt.adcca.model.enums.ClinicalStatus

// --- Responses ---

data class SquadAthleteResponse(
    val athleteId: UUID,
    val name: String,
    val birthDate: String,
    val gender: String,
    val jerseyNumber: Int?,
    val photoUrl: String?,
    val height: Int?,
    val weight: Int?,
    val clinicalStatus: ClinicalStatusResponse?,
)

data class ClinicalStatusResponse(
    val status: ClinicalStatus,
    val injuryDescription: String?,
    val expectedReturn: LocalDate?,
    val notes: String?,
    val updatedAt: Instant?,
)

// --- Requests ---

data class UpdateClinicalStatusRequest(
    @field:NotNull
    val status: ClinicalStatus,
    @field:Size(max = 500)
    val injuryDescription: String? = null,
    val expectedReturn: LocalDate? = null,
    @field:Size(max = 2000)
    val notes: String? = null,
)
