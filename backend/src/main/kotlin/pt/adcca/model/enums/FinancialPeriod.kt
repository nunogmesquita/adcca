package pt.adcca.model.enums

enum class FinancialPeriod {
    THIS_MONTH,
    THIS_QUARTER,
    THIS_YEAR,
    LAST_YEAR,

    /** A sports season window (1 Sept of the first year to 31 Aug of the second), resolved from the season name. */
    BY_SEASON,
    CUSTOM,
}
