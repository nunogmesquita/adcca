package pt.adcca.controller.dto

import pt.adcca.model.enums.EmdStatus

data class EmdResponse(
    /** Only athletes of a team with age rules are asked for one. */
    val applies: Boolean,
    val status: EmdStatus,
    /** The season the state is for; null without an active season. */
    val season: String?,
)

data class EmdRequest(val status: EmdStatus? = null)
