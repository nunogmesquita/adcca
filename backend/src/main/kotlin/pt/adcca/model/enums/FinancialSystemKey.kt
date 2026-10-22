package pt.adcca.model.enums

import pt.adcca.model.LineItemType

/**
 * Identifies the financial categories the application depends on. A system category can be
 * renamed but never deleted or retyped. [lineItem] is set for the revenue categories fed by paid
 * invoice lines: those take no manual entries, the report fills them from the invoices.
 */
enum class FinancialSystemKey(
    val type: FinancialCategoryType,
    val lineItem: LineItemType? = null,
) {
    HONORARIOS(FinancialCategoryType.COST),
    MONTHLY_FEE(FinancialCategoryType.REVENUE, LineItemType.MONTHLY_FEE),
    ENROLLMENT_FEE(FinancialCategoryType.REVENUE, LineItemType.ENROLLMENT_FEE),
    INSURANCE(FinancialCategoryType.REVENUE, LineItemType.INSURANCE),
    EQUIPMENT(FinancialCategoryType.REVENUE, LineItemType.EQUIPMENT),
    FERIAS_DESPORTIVAS(FinancialCategoryType.REVENUE, LineItemType.FERIAS_DESPORTIVAS),
    COLONIAS(FinancialCategoryType.REVENUE, LineItemType.COLONIAS),
    ;

    val allowsManualEntries: Boolean get() = lineItem == null
}
