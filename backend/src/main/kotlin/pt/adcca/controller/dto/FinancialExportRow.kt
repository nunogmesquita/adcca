package pt.adcca.controller.dto

import java.math.BigDecimal

data class FinancialExportRow(
    val date: String,
    val source: String,
    val category: String,
    val description: String,
    val type: String,
    val amount: BigDecimal,
)
