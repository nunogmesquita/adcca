package pt.adcca.controller.dto

import java.math.BigDecimal

data class SchedulesContentResponse(
    val siblingDiscount: BigDecimal,
    val multiActivityDiscount: BigDecimal,
    val infoItems: List<String>,
)
