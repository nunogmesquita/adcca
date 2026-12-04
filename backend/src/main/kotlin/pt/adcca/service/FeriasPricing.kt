package pt.adcca.service

import java.math.BigDecimal
import java.math.RoundingMode
import java.time.LocalDate
import java.time.temporal.IsoFields
import pt.adcca.model.SelectedTier

/** The rates a booking is priced at: per day, and optionally per full week and per full edition. */
data class FeriasPrices(
    val day: BigDecimal,
    val week: BigDecimal? = null,
    val edition: BigDecimal? = null,
)

/** What a set of days costs, with how it was counted. */
data class FeriasQuote(
    val total: BigDecimal,
    val fullWeeks: Int,
    val individualDays: Int,
    val fullEdition: Boolean,
    val prices: FeriasPrices,
) {
    /** The breakdown kept on the enrollment (selected_tiers) and shown to the admin. */
    val tiers: List<SelectedTier>
        get() = when {
            fullEdition -> listOf(SelectedTier("edition", "Edição completa", 1, total))
            else -> listOfNotNull(
                prices.week?.takeIf { fullWeeks > 0 }?.let { SelectedTier("week", "Semana completa", fullWeeks, it) },
                SelectedTier("day", "Dia avulso", individualDays, prices.day).takeIf { individualDays > 0 },
            )
        }
}

/**
 * Prices a Férias booking. A week whose open days are all booked costs the week price, and booking
 * every open day of the edition costs the edition price, but only when that is cheaper than the days
 * added up: a short week of one or two open days never costs more than its days.
 */
object FeriasPricing {

    fun quote(openDays: Collection<LocalDate>, selected: Collection<LocalDate>, prices: FeriasPrices): FeriasQuote {
        val days = selected.toSet()
        val open = openDays.toSet()
        var total = BigDecimal.ZERO
        var fullWeeks = 0
        var individualDays = 0
        for ((week, booked) in days.groupBy(::weekOf)) {
            val weekOpen = open.filter { weekOf(it) == week }.toSet()
            val byDay = prices.day.multiply(BigDecimal(booked.size))
            val weekPrice = prices.week?.takeIf { weekOpen.isNotEmpty() && booked.toSet() == weekOpen }
            if (weekPrice != null && weekPrice < byDay) {
                total += weekPrice
                fullWeeks++
            } else {
                total += byDay
                individualDays += booked.size
            }
        }
        val editionPrice = prices.edition?.takeIf { open.isNotEmpty() && days == open }
        if (editionPrice != null && editionPrice < total) {
            return FeriasQuote(editionPrice, fullWeeks = 0, individualDays = 0, fullEdition = true, prices = prices)
        }
        return FeriasQuote(total, fullWeeks, individualDays, fullEdition = false, prices = prices)
    }

    /** [gross] less [percent]%, rounded half up to the cent (the sibling or educator discount). */
    fun lessPercent(gross: BigDecimal, percent: BigDecimal): BigDecimal =
        gross.multiply(HUNDRED.subtract(percent)).divide(HUNDRED, 2, RoundingMode.HALF_UP)

    private val HUNDRED: BigDecimal = BigDecimal("100")

    private fun weekOf(day: LocalDate) =
        day.get(IsoFields.WEEK_BASED_YEAR) to day.get(IsoFields.WEEK_OF_WEEK_BASED_YEAR)
}
