package pt.adcca.controller.dto

data class ParentListResponse(
    val id: String,
    val name: String,
    val email: String,
    val phone: String?,
    val nif: String?,
    val relation: String,
    val whatsAppConsent: Boolean,
    val athleteCount: Int,
    val athleteNames: List<String>,
)

data class ParentDetailResponse(
    val id: String,
    val name: String,
    val email: String,
    val phone: String?,
    val nif: String?,
    val cc: String?,
    val relation: String,
    val whatsAppConsent: Boolean,
    val athletes: List<ParentAthleteResponse>,
    val createdAt: String,
)

data class ParentAthleteResponse(
    val id: String,
    val name: String,
    val birthDate: String,
    val gender: String,
    val schoolYear: String?,
    val activeSports: List<String>,
)
