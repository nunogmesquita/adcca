package pt.adcca.controller.dto

import pt.adcca.model.WarmupBlock
import pt.adcca.model.WarmupContent

data class SaveWarmupRequest(
    /** The version being edited; refused when someone saved a newer one. */
    val version: Long? = null,
    val field: List<WarmupBlock>? = null,
    val goalkeeper: List<WarmupBlock>? = null,
)

data class WarmupResponse(
    /** False while the team has saved nothing and this is the suggested warm-up. */
    val exists: Boolean,
    /** True when this game has its own version. */
    val override: Boolean,
    val version: Long?,
    val content: WarmupContent,
)
