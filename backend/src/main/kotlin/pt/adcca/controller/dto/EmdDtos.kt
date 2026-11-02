package pt.adcca.controller.dto

import java.time.LocalDate
import pt.adcca.model.enums.EmdStatus

data class EmdResponse(
    /** Only athletes of a team with age rules are asked for one. */
    val applies: Boolean,
    val expiresOn: LocalDate?,
    val fit: Boolean?,
    val status: EmdStatus,
)

data class EmdRequest(val expiresOn: LocalDate? = null, val fit: Boolean? = null)
