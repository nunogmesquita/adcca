package pt.adcca.controller.dto

import pt.adcca.model.enums.Modelo2Status

data class Modelo2Response(
    /** Only Futsal players hand one in. */
    val applies: Boolean,
    val status: Modelo2Status,
    /** The season the state is for; null without an active season. */
    val season: String?,
)

data class Modelo2Request(val status: Modelo2Status? = null)
