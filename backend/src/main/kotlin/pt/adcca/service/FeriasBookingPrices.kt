package pt.adcca.service

import java.math.BigDecimal
import java.math.RoundingMode
import java.time.LocalDate
import pt.adcca.error.BadRequestException
import pt.adcca.error.Messages
import pt.adcca.model.FeriasDesportivasEdition
import pt.adcca.model.FeriasDesportivasEnrollment

private val HUNDRED: BigDecimal = BigDecimal.ONE.movePointRight(2)

/**
 * Prices a Férias booking: its days at the rates it was booked at (a snapshot), less the sibling
 * discount when it has one.
 */
object FeriasBookingPrices {

    /** Reprices the booking's days, keeping the price before the discount as its gross amount. */
    fun reprice(booking: FeriasDesportivasEnrollment) {
        val quote = quote(booking, booking.days(), pricesOf(booking))
        booking.grossAmount = quote.total
        booking.totalAmount = net(booking, quote.total)
        booking.selectedTiers = quote.tiers
    }

    /** What [days] would cost the booking at [prices], after its discount. */
    fun total(booking: FeriasDesportivasEnrollment, days: List<LocalDate>, prices: FeriasPrices): BigDecimal =
        net(booking, quote(booking, days, prices).total)

    /** The rates the booking was made at, or the edition's current ones for a booking older than the snapshot. */
    fun pricesOf(booking: FeriasDesportivasEnrollment): FeriasPrices {
        if (booking.pricePerDay == null) snapshot(booking, booking.edition)
        return FeriasPrices(day = booking.pricePerDay!!, week = booking.pricePerWeek, edition = booking.pricePerEdition)
    }

    fun snapshot(booking: FeriasDesportivasEnrollment, edition: FeriasDesportivasEdition) {
        val prices = ratePrices(edition, booking.isAdccaAthlete)
        booking.pricePerDay = prices.day
        booking.pricePerWeek = prices.week
        booking.pricePerEdition = prices.edition
    }

    /** The edition's current rates for an athlete or anyone else. */
    fun ratePrices(edition: FeriasDesportivasEdition, athlete: Boolean) = FeriasPrices(
        day = (if (athlete) edition.pricePerDayAthlete else edition.pricePerDayNonAthlete)
            ?: throw BadRequestException(Messages.FERIAS_DAY_PRICE_MISSING),
        week = if (athlete) edition.pricePerWeekAthlete else edition.pricePerWeekNonAthlete,
        edition = if (athlete) edition.pricePerEditionAthlete else edition.pricePerEditionNonAthlete,
    )

    private fun quote(booking: FeriasDesportivasEnrollment, days: List<LocalDate>, prices: FeriasPrices) =
        FeriasPricing.quote(FeriasCalendar.openDays(booking.edition), days, prices)

    /** The bigger of the sibling and educator discounts; they never add up. */
    private fun net(booking: FeriasDesportivasEnrollment, gross: BigDecimal): BigDecimal {
        val percent = booking.effectiveDiscountPercent() ?: return gross
        return gross.multiply(HUNDRED.subtract(percent)).divide(HUNDRED, 2, RoundingMode.HALF_UP)
    }
}
