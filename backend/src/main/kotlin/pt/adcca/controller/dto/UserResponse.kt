package pt.adcca.controller.dto

import java.time.Instant
import pt.adcca.service.AccountStatus

data class UserResponse(
    val email: String,
    val name: String?,
    val groups: List<String>,
    val status: AccountStatus,
    val createdAt: Instant?,
    /** The coach record linked to this account, for the "Ver treinador" link. */
    val coachId: String?,
)
