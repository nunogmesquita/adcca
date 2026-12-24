package pt.adcca.service

import java.math.BigDecimal
import java.math.RoundingMode
import java.time.LocalDate
import java.time.format.DateTimeFormatter
import java.time.temporal.IsoFields
import java.util.Locale
import java.util.UUID
import org.springframework.stereotype.Service
import org.springframework.transaction.annotation.Transactional
import pt.adcca.model.FeriasDesportivasEnrollment
import pt.adcca.model.FeriasDesportivasEnrollmentStatus
import pt.adcca.model.FeriasOfferStatus
import pt.adcca.repository.FeriasDesportivasEnrollmentRepository
import pt.adcca.repository.FeriasOfferRepository

/** One child in a Férias email: the days they have, and the days still waiting for a place. */
data class FeriasEmailChild(
    val childName: String,
    val weeks: List<String>,
    val waitingWeeks: List<String>,
    val cancelled: Boolean,
    /** "Desconto de irmãos de 10%", when the child has it. */
    val discount: String? = null,
    /** Waiting days offered a place, to accept or refuse in the portal by [offerDeadline]. */
    val offeredWeeks: List<String> = emptyList(),
    val offerDeadline: String? = null,
)

/** How one invoice of the change is paid, as the email shows it. */
data class FeriasEmailPayment(
    val childName: String,
    val amount: String,
    val dueDate: String?,
    val mbEntity: String?,
    val mbReference: String?,
    val mbValidUntil: String?,
    val payLink: String?,
    /** [payLink] is our own page, which takes both methods. */
    val ownPage: Boolean = false,
    val noteNumber: String?,
)

/**
 * Tells each family about a change to its Férias bookings in one email: what each child is booked
 * for, then how to pay (the only place the amount appears), what will be refunded, or that there is
 * nothing to pay.
 */
@Service
class FeriasNotifier(
    private val enrollmentRepository: FeriasDesportivasEnrollmentRepository,
    private val offerRepository: FeriasOfferRepository,
    private val emailService: EmailService,
    private val clock: java.time.Clock = java.time.Clock.system(pt.adcca.config.BusinessTime.ZONE_ID),
) {

    @Transactional(readOnly = true)
    fun notify(
        change: FeriasChange,
        outcomes: Map<UUID, FeriasBillingOutcome?>,
        billingFailed: Set<UUID> = emptySet(),
    ) {
        enrollmentRepository.findAllById(outcomes.keys).groupBy { it.parent.id }.values.forEach { family ->
            val parent = family.first().parent
            // Siblings booked together share one invoice: one payment, naming all of them.
            val payments = family.filter { outcomes[it.id]?.invoiceToPay != null }
                .groupBy { outcomes[it.id]!!.invoiceToPay!!.id }
                .values.mapNotNull { sharing ->
                    payment(sharing.first(), outcomes[sharing.first().id]!!)
                        ?.copy(childName = sharing.map { it.childName }.distinct().joinToString(" e "))
                }
            val notices = family.mapNotNull { outcomes[it.id]?.notice }.distinctBy { it.noteNumber }
            val refund = family.sumOf { outcomes[it.id]?.refund ?: BigDecimal.ZERO }
            val live = family.filter { it.status != FeriasDesportivasEnrollmentStatus.CANCELLED }
            val kind = when {
                change == FeriasChange.CONFIRMED && live.isNotEmpty() && live.all { it.waitlisted } ->
                    FeriasChange.WAITLISTED
                // A sibling's cancellation reprices this family's booking without cancelling it.
                change == FeriasChange.CANCELLED && live.isNotEmpty() -> FeriasChange.DISCOUNT_REMOVED
                else -> change
            }
            emailService.sendFeriasBooking(
                email = parent.email,
                parentName = parent.name,
                change = kind,
                editionName = family.first().edition.name,
                children = children(family),
                payments = payments,
                refund = refund.takeIf { it.signum() > 0 }?.let(::money),
                attachment = notices.singleOrNull(),
                paymentToFollow = family.any { it.id in billingFailed },
            )
        }
    }

    private fun children(family: List<FeriasDesportivasEnrollment>): List<FeriasEmailChild> =
        family.groupBy { it.childName }.map { (name, bookings) ->
            val live = bookings.filter { it.status != FeriasDesportivasEnrollmentStatus.CANCELLED }
            val offer = live.filter { it.waitlisted }.firstNotNullOfOrNull { booking ->
                offerRepository.findByWaitlistedEnrollmentIdAndStatus(
                    booking.id!!,
                    FeriasOfferStatus.OPEN,
                ).firstOrNull()
            }
            val offered = offer?.days?.map(LocalDate::parse).orEmpty()
            FeriasEmailChild(
                childName = name,
                weeks = weeks(live.filter { !it.waitlisted }.flatMap { it.days() }),
                waitingWeeks = weeks(live.filter { it.waitlisted }.flatMap { it.days() } - offered.toSet()),
                cancelled = live.isEmpty(),
                discount = live.firstNotNullOfOrNull(::discountLabel),
                offeredWeeks = weeks(offered),
                offerDeadline = offer?.expiresAt?.atZone(clock.zone)?.format(DEADLINE),
            )
        }

    private fun payment(booking: FeriasDesportivasEnrollment, outcome: FeriasBillingOutcome): FeriasEmailPayment? {
        val invoice = outcome.invoiceToPay ?: return null
        val multibanco = outcome.notice?.instruments?.multibanco
        return FeriasEmailPayment(
            childName = booking.childName,
            amount = money(invoice.netAmount),
            dueDate = invoice.dueDate?.format(DATE),
            mbEntity = multibanco?.entity,
            mbReference = multibanco?.reference?.let(PaymentDisplay::reference),
            mbValidUntil = multibanco?.let(PaymentDisplay::lastPayableDate)?.format(DATE),
            payLink = outcome.notice?.instruments?.payUrl,
            ownPage = outcome.notice?.instruments?.pageUrl != null,
            noteNumber = outcome.notice?.noteNumber,
        )
    }

    /** "Desconto de irmãos de 10%" or "Desconto de filho de educador de 15%": the one that applies. */
    private fun discountLabel(booking: FeriasDesportivasEnrollment): String? {
        val percent = booking.effectiveDiscountPercent() ?: return null
        val shown = percent.stripTrailingZeros().toPlainString().replace('.', ',')
        val educator = booking.educatorDiscount &&
            booking.educatorDiscountPercent?.compareTo(percent) == 0
        return if (educator) "Desconto de filho de educador de $shown%" else "Desconto de irmãos de $shown%"
    }

    companion object {
        private val PT = Locale.of("pt", "PT")
        private val DATE: DateTimeFormatter = DateTimeFormatter.ofPattern("dd/MM/yyyy")
        private val DAY: DateTimeFormatter = DateTimeFormatter.ofPattern("EEE d", PT)
        private val WEEK_START: DateTimeFormatter = DateTimeFormatter.ofPattern("d MMM", PT)
        private val DEADLINE: DateTimeFormatter = DateTimeFormatter.ofPattern("dd/MM/yyyy 'às' HH:mm")

        /** "150,00 €". */
        fun money(amount: BigDecimal): String =
            amount.setScale(2, RoundingMode.HALF_UP).toPlainString().replace('.', ',') + " €"

        /** The days grouped by week: "Semana de 21 dez.: seg. 21, ter. 22, qua. 23". */
        fun weeks(days: List<LocalDate>): List<String> =
            days.distinct().sorted()
                .groupBy { it.get(IsoFields.WEEK_BASED_YEAR) to it.get(IsoFields.WEEK_OF_WEEK_BASED_YEAR) }
                .values.map { week ->
                    "Semana de ${week.first().format(WEEK_START)}: " + week.joinToString(", ") { it.format(DAY) }
                }
    }
}
