package pt.adcca.model.enums

enum class FinancialPeriod {
    THIS_MONTH,
    THIS_QUARTER,
    THIS_YEAR,
    LAST_YEAR,

    /**
     * A sports season window (1 Aug of the first year to 31 Jul of the second, see SeasonDateWindow),
     * resolved from the season name.
     */
    BY_SEASON,
    CUSTOM,
}
