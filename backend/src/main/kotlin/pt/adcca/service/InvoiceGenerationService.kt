package pt.adcca.service

import java.math.BigDecimal
import java.time.YearMonth
import java.util.UUID
import org.springframework.stereotype.Service
import org.springframework.transaction.annotation.Transactional
import pt.adcca.error.Messages
import pt.adcca.error.NotFoundException
import pt.adcca.model.Activity
import pt.adcca.model.AssociationSettings
import pt.adcca.model.Athlete
import pt.adcca.model.Enrollment
import pt.adcca.model.EnrollmentStatus
import pt.adcca.model.EquipmentOrderStatus
import pt.adcca.model.Invoice
import pt.adcca.model.InvoiceLineItem
import pt.adcca.model.InvoiceStatus
import pt.adcca.model.LineItemType
import pt.adcca.model.Parent
import pt.adcca.repository.AthleteRepository
import pt.adcca.repository.EnrollmentRepository
import pt.adcca.repository.InvoiceLineItemRepository
import pt.adcca.repository.InvoiceRepository
import pt.adcca.repository.ParentRepository

@Service
@Suppress("TooManyFunctions")
class InvoiceGenerationService(
    private val invoiceRepository: InvoiceRepository,
    private val invoiceLineItemRepository: InvoiceLineItemRepository,
    private val parentRepository: ParentRepository,
    private val athleteRepository: AthleteRepository,
    private val enrollmentRepository: EnrollmentRepository,
    private val feeCalculationService: FeeCalculationService,
    private val settingsService: SettingsService,
    private val feeSuspensionService: FeeSuspensionService,
    private val parentCreditService: ParentCreditService,
    private val equipmentOrderService: EquipmentOrderService,
    private val coloniasEnrollmentService: ColoniasEnrollmentService,
) {

    /**
     * Generates a monthly invoice for a parent. Returns null if no charges exist.
     * Idempotent: returns existing invoice if already generated for that month.
     */
    @Transactional
    fun generateForParent(parentId: UUID, referenceMonth: String): Invoice? {
        val existing = invoiceRepository.findLiveRegular(parentId, referenceMonth)
        if (existing != null) return existing

        val parent = parentRepository.findById(parentId)
            .orElseThrow { NotFoundException(Messages.PARENT_NOT_FOUND.format(parentId)) }

        // A parent suspension pauses activity fees only; equipment and summer programmes the
        // family ordered that month are still billed.
        val feesSuspended = feeSuspensionService.isParentSuspended(parentId)

        val invoice = Invoice(
            parent = parent,
            referenceMonth = referenceMonth,
            grossAmount = BigDecimal.ZERO,
            netAmount = BigDecimal.ZERO,
        )

        val lineItems = withoutAlreadyBilled(
            parentId,
            referenceMonth,
            collectLineItems(parentId, referenceMonth, invoice, includeActivityFees = !feesSuspended),
        )
        return if (lineItems.isEmpty()) null else finalizeInvoice(invoice, lineItems, parentId)
    }

    /**
     * Drops what a live invoice of the parent already bills: a month's fee or a camp place billed on
     * an off-cycle catch-up invoice, or by an invoice that replaced a cancelled one. Initial fees are
     * already netted by [InvoiceLineItemRepository.sumSeasonCharge].
     */
    private fun withoutAlreadyBilled(
        parentId: UUID,
        referenceMonth: String,
        lineItems: List<InvoiceLineItem>,
    ): List<InvoiceLineItem> {
        val fees = invoiceLineItemRepository.enrollmentsBilledFor(parentId, referenceMonth).toSet()
        val fixedFees = invoiceLineItemRepository.fixedFeesBilledFor(parentId, referenceMonth).toSet()
        val colonias = invoiceLineItemRepository.coloniasBilledFor(parentId).toSet()
        return lineItems.filterNot { line ->
            (line.type == LineItemType.MONTHLY_FEE && line.enrollment?.id in fees) ||
                (line.isFixedFee() && line.athleteId in fixedFees) ||
                line.coloniasEnrollment?.id in colonias
        }
    }

    private fun InvoiceLineItem.isFixedFee() =
        type == LineItemType.MONTHLY_FEE && enrollment == null && athleteId != null

    /**
     * Generates the off-cycle catch-up invoices for enrollments that became active together after
     * the month's batch run: one invoice per parent covering ONLY those enrollments' charges for
     * [referenceMonth] (each prorated join-month monthly fee, plus the season's one-time initial
     * fees: insurance and annual enrollment, once per athlete). The athletes are billed immediately
     * on a separate document rather than waiting for (and mixing into) the next month's invoice.
     *
     * Unlike [generateForParent] this is NOT keyed by parent+month, so enrollments activated in
     * separate requests each get their own invoice. Enrollments that are not active, are suspended
     * or fall outside the season's billing window are skipped; a parent with nothing left to bill
     * gets no invoice.
     */
    @Transactional
    fun generateCatchUpForEnrollments(enrollmentIds: List<UUID>, referenceMonth: String): List<Invoice> {
        val billable = enrollmentIds.distinct()
            .map { id ->
                enrollmentRepository.findById(id)
                    .orElseThrow { NotFoundException(Messages.ENROLLMENT_NOT_FOUND.format(id)) }
            }
            .filter { isCatchUpBillable(it, referenceMonth) }

        val byParent = billable.groupBy { it.athlete.parent.id!! }.values
        return byParent.mapNotNull { catchUpInvoiceFor(it.first().athlete.parent, it, referenceMonth) }
    }

    /** Nothing to bill when the enrollment is not active, off-season (outside Sept-June) or suspended. */
    private fun isCatchUpBillable(enrollment: Enrollment, referenceMonth: String): Boolean {
        val athleteId = enrollment.athlete.id!!
        val offSeason = !BillingCalendar.billingWindow(enrollment.activity.season)
            .contains(YearMonth.parse(referenceMonth))
        val suspended = feeSuspensionService.isParentSuspended(enrollment.athlete.parent.id!!) ||
            feeSuspensionService.isAthleteSuspended(athleteId) ||
            feeSuspensionService.isEnrollmentSuspended(enrollment.id!!)
        return enrollment.status == EnrollmentStatus.ACTIVE && !offSeason && !suspended
    }

    private fun catchUpInvoiceFor(parent: Parent, enrollments: List<Enrollment>, referenceMonth: String): Invoice? {
        val invoice = Invoice(
            parent = parent,
            referenceMonth = referenceMonth,
            grossAmount = BigDecimal.ZERO,
            netAmount = BigDecimal.ZERO,
            offCycle = true,
        )
        val settings = settingsService.getSettings()
        val lineItems = mutableListOf<InvoiceLineItem>()
        // A month's fee already on a live invoice (the regular run, or a catch-up running alongside
        // it) is not billed again.
        val billedFees = invoiceLineItemRepository.enrollmentsBilledFor(parent.id!!, referenceMonth).toSet()
        val billedFixedFees = invoiceLineItemRepository.fixedFeesBilledFor(parent.id!!, referenceMonth).toSet()

        enrollments.groupBy { it.athlete.id!! }.values.forEach { athleteEnrollments ->
            val athlete = athleteEnrollments.first().athlete
            val activeEnrollments = enrollmentRepository.findByAthleteId(athlete.id!!)
                .filter { it.status == EnrollmentStatus.ACTIVE }
            if (athlete.feeOverrideAmount != null) {
                // The fixed fee covers every activity: a new one adds no monthly fee, unless it is the
                // athlete's only billable activity this month and so the fixed fee is not billed yet.
                val caughtUp = athleteEnrollments.map { it.id }.toSet()
                val alreadyOnFixedFee = athlete.id in billedFixedFees ||
                    activeEnrollments.any { it.id !in caughtUp && isFixedFeeBillable(it, invoice) }
                if (!alreadyOnFixedFee) addFixedFee(athlete, invoice, lineItems)
                addInitialFees(athlete, athleteEnrollments, invoice, lineItems, forceInitialFees = true)
                return@forEach
            }
            val discountContext = feeCalculationService.resolveDiscountContext(athlete, activeEnrollments)
            athleteEnrollments.filter { it.id !in billedFees }.forEach { enrollment ->
                addMonthlyFee(
                    enrollment,
                    settings,
                    discountContext.hasSibling,
                    discountContext.isCoachChild,
                    discountContext.activeEnrollmentCount,
                    athlete,
                    invoice,
                    lineItems,
                )
            }
            if (!feeCalculationService.waivesInitialFees(settings, discountContext)) {
                addInitialFees(athlete, athleteEnrollments, invoice, lineItems, forceInitialFees = true)
            }
        }

        return if (lineItems.isEmpty()) null else finalizeInvoice(invoice, lineItems, parent.id!!)
    }

    /**
     * Off-cycle invoice for a single colónias place confirmed after its billing month's run
     * (see [CampCatchUpBillingListener]). Returns null if the place is no longer confirmed.
     */
    @Transactional
    fun generateCatchUpForCamp(event: CampEnrollmentConfirmedEvent): Invoice? {
        val (parent, lineItem) = when (event.program) {
            CampProgram.COLONIAS -> {
                val enrollment = coloniasEnrollmentService.findById(event.enrollmentId)
                if (enrollment.waitlisted || enrollment.status == pt.adcca.model.ColoniasEnrollmentStatus.CANCELLED) {
                    return null
                }
                enrollment.parent to { invoice: Invoice -> coloniasLineItem(invoice, enrollment) }
            }
        }
        val invoice = Invoice(
            parent = parent,
            referenceMonth = event.billingMonth,
            grossAmount = BigDecimal.ZERO,
            netAmount = BigDecimal.ZERO,
            offCycle = true,
        )
        return finalizeInvoice(invoice, listOf(lineItem(invoice)), parent.id!!)
    }

    /** The place's line; the place is then INVOICED (no longer a pending purchase of the EE). */
    private fun coloniasLineItem(invoice: Invoice, enrollment: pt.adcca.model.ColoniasEnrollment): InvoiceLineItem {
        enrollment.status = pt.adcca.model.ColoniasEnrollmentStatus.INVOICED
        return InvoiceLineItem(
            invoice = invoice,
            coloniasEnrollment = enrollment,
            description = "Colónias - ${enrollment.childName}",
            amount = enrollment.amount,
            type = LineItemType.COLONIAS,
        )
    }

    private fun finalizeInvoice(
        invoice: Invoice,
        lineItems: List<InvoiceLineItem>,
        parentId: UUID,
    ): Invoice {
        val grossAmount = lineItems.sumOf { it.netAmount }
        invoice.grossAmount = grossAmount
        val creditApplied = parentCreditService.applyToInvoice(parentId, invoice, grossAmount)
        invoice.creditApplied = creditApplied
        invoice.netAmount = grossAmount.subtract(creditApplied).max(BigDecimal.ZERO)
        invoice.status = InvoiceStatus.DRAFT
        invoice.lineItems.addAll(lineItems)
        return invoiceRepository.save(invoice)
    }

    private fun collectLineItems(
        parentId: UUID,
        referenceMonth: String,
        invoice: Invoice,
        includeActivityFees: Boolean,
    ): List<InvoiceLineItem> {
        val lineItems = mutableListOf<InvoiceLineItem>()
        if (includeActivityFees) addEnrollmentFees(parentId, invoice, lineItems)
        addEquipmentOrders(parentId, referenceMonth, invoice, lineItems)
        addColoniasCharges(parentId, referenceMonth, invoice, lineItems)
        return lineItems
    }

    private fun addEnrollmentFees(
        parentId: UUID,
        invoice: Invoice,
        lineItems: MutableList<InvoiceLineItem>,
    ) {
        // Archived athletes have nothing live to bill.
        val athletes = athleteRepository.findByParentIdAndDeletedAtIsNull(parentId)
        val settings = settingsService.getSettings()
        athletes
            .filter { !feeSuspensionService.isAthleteSuspended(it.id!!) }
            .forEach { athlete -> processAthleteFees(athlete, settings, invoice, lineItems) }
    }

    private fun processAthleteFees(
        athlete: Athlete,
        settings: AssociationSettings,
        invoice: Invoice,
        lineItems: MutableList<InvoiceLineItem>,
    ) {
        val enrollments = enrollmentRepository.findByAthleteId(athlete.id!!)
            .filter { it.status == EnrollmentStatus.ACTIVE }

        if (enrollments.isEmpty()) return

        // A fixed fee of 0 means a free athlete: no monthly fee, not the full one.
        if (athlete.feeOverrideAmount != null) {
            addAthleteOverrideFee(athlete, enrollments, invoice, lineItems)
            return
        }

        // Use shared discount context resolution
        val discountContext = feeCalculationService.resolveDiscountContext(athlete, enrollments)

        val billable = enrollments.filter { !feeSuspensionService.isEnrollmentSuspended(it.id!!) }
        billable.forEach { enrollment ->
            addMonthlyFee(
                enrollment,
                settings,
                discountContext.hasSibling,
                discountContext.isCoachChild,
                discountContext.activeEnrollmentCount,
                athlete,
                invoice,
                lineItems,
            )
        }
        // A 100% discount (say, a coach's child) waives the insurance and enrolment fee too.
        if (!feeCalculationService.waivesInitialFees(settings, discountContext)) {
            addInitialFees(athlete, billable, invoice, lineItems)
        }
    }

    private fun addAthleteOverrideFee(
        athlete: Athlete,
        enrollments: List<Enrollment>,
        invoice: Invoice,
        lineItems: MutableList<InvoiceLineItem>,
    ) {
        // The fixed fee is charged when at least one activity is billable this month: inside its
        // season's window (no fee in July/August) and not suspended (no fee while every activity is).
        if (enrollments.any { isFixedFeeBillable(it, invoice) }) addFixedFee(athlete, invoice, lineItems)
        addInitialFees(
            athlete,
            enrollments.filter { !feeSuspensionService.isEnrollmentSuspended(it.id!!) },
            invoice,
            lineItems,
        )
    }

    private fun isFixedFeeBillable(enrollment: Enrollment, invoice: Invoice): Boolean =
        isWithinBillingWindow(enrollment, invoice) && !feeSuspensionService.isEnrollmentSuspended(enrollment.id!!)

    /** The athlete's fixed monthly fee; a fixed fee of 0 means a free athlete and adds no line. */
    private fun addFixedFee(athlete: Athlete, invoice: Invoice, lineItems: MutableList<InvoiceLineItem>) {
        if (athlete.feeOverrideAmount!!.signum() <= 0) return
        lineItems.add(
            InvoiceLineItem(
                invoice = invoice,
                description = "Mensalidade ${athlete.name} (valor fixado)",
                amount = athlete.feeOverrideAmount!!,
                type = LineItemType.MONTHLY_FEE,
                // Marks the line as this athlete's fixed fee, so no other invoice bills the month again.
                athleteId = athlete.id,
            ),
        )
    }

    private fun addMonthlyFee(
        enrollment: Enrollment,
        settings: AssociationSettings,
        hasSibling: Boolean,
        isCoachChild: Boolean,
        activeCount: Int,
        athlete: Athlete,
        invoice: Invoice,
        lineItems: MutableList<InvoiceLineItem>,
    ) {
        // The monthly fee is only charged within the season's Sept-June window. Off-season months
        // (July/August) bill nothing even if the enrollment is still ACTIVE.
        if (!isWithinBillingWindow(enrollment, invoice)) return

        val breakdown = feeCalculationService.computeFeeBreakdown(
            enrollment = enrollment,
            settings = settings,
            hasSibling = hasSibling,
            isCoachChild = isCoachChild,
            activeEnrollmentCount = activeCount,
            billingMonth = YearMonth.parse(invoice.referenceMonth),
        )

        // Proration may reduce the fee to zero for a late joiner's effective start month, or for any
        // month before the enrollment's first billed month; such months add no monthly-fee line.
        val fee = breakdown.totalMonthlyFee
        if (fee > BigDecimal.ZERO) {
            // The line carries the fee before discounts and the discount apart, so the bill can show it.
            val before = (breakdown.billedBase ?: fee).max(fee)
            lineItems.add(
                InvoiceLineItem(
                    invoice = invoice,
                    enrollment = enrollment,
                    description = "${enrollment.activity.sport} - ${enrollment.activity.level} (${athlete.name})",
                    amount = before,
                    discount = before.subtract(fee),
                    type = LineItemType.MONTHLY_FEE,
                ),
            )
        }
    }

    /**
     * Adds the season's one-time initial fees (insurance, annual enrollment) to the invoice.
     *
     * An athlete pays each fee once per season, however many activities they are in: when the
     * activities' fees differ, the highest one applies. What earlier invoices already charged for
     * the season counts towards it, so a later, dearer activity only adds the difference.
     *
     * They go on the athlete's first invoice of the season, whatever the month: September for most,
     * the joining month for a mid-season joiner. What was already charged (not cancelled) is
     * subtracted, so later invoices add nothing. Regular invoices only add them inside the season's
     * billing window; [forceInitialFees] lets the off-cycle catch-up invoice add them as well.
     */
    private fun addInitialFees(
        athlete: Athlete,
        enrollments: List<Enrollment>,
        invoice: Invoice,
        lineItems: MutableList<InvoiceLineItem>,
        forceInitialFees: Boolean = false,
    ) {
        enrollments
            .filter { forceInitialFees || isWithinBillingWindow(it, invoice) }
            .groupBy { it.activity.season }
            .forEach { (season, inSeason) ->
                addInitialFee(athlete, season, inSeason, invoice, lineItems, LineItemType.INSURANCE, "Seguro") {
                    it.insuranceFee
                }
                addInitialFee(
                    athlete,
                    season,
                    inSeason,
                    invoice,
                    lineItems,
                    LineItemType.ENROLLMENT_FEE,
                    "Taxa de inscrição",
                ) { it.annualEnrollmentFee }
            }
    }

    private fun addInitialFee(
        athlete: Athlete,
        season: String,
        enrollments: List<Enrollment>,
        invoice: Invoice,
        lineItems: MutableList<InvoiceLineItem>,
        type: LineItemType,
        label: String,
        feeOf: (Activity) -> BigDecimal?,
    ) {
        val highest = enrollments
            .filter { (feeOf(it.activity) ?: BigDecimal.ZERO) > BigDecimal.ZERO }
            .maxByOrNull { feeOf(it.activity)!! }
            ?: return
        val owed = feeOf(highest.activity)!! - invoiceLineItemRepository.sumSeasonCharge(athlete.id!!, season, type)
        if (owed <= BigDecimal.ZERO) return
        lineItems.add(
            InvoiceLineItem(
                invoice = invoice,
                enrollment = highest,
                description = "$label - ${highest.activity.sport} (${athlete.name})",
                amount = owed,
                type = type,
                athleteId = athlete.id,
                season = season,
            ),
        )
    }

    /** True when [invoice]'s reference month falls within the enrollment season's Sept-June window. */
    private fun isWithinBillingWindow(enrollment: Enrollment, invoice: Invoice): Boolean =
        BillingCalendar.billingWindow(enrollment.activity.season)
            .contains(YearMonth.parse(invoice.referenceMonth))

    private fun addEquipmentOrders(
        parentId: UUID,
        referenceMonth: String,
        invoice: Invoice,
        lineItems: MutableList<InvoiceLineItem>,
    ) {
        val orders = equipmentOrderService.listBillable(parentId, referenceMonth)
            .filter { it.status != EquipmentOrderStatus.CANCELLED }
        orders.forEach { order ->
            lineItems.add(
                InvoiceLineItem(
                    invoice = invoice,
                    equipmentOrder = order,
                    description = "Equipamento (${order.athlete?.name ?: order.recipientName ?: "—"})",
                    // An admin override (e.g. a discount) replaces the computed total.
                    amount = order.overrideAmount ?: order.totalAmount,
                    type = LineItemType.EQUIPMENT,
                ),
            )
        }
        EquipmentOrderBilling.markInvoiced(orders)
    }

    private fun addColoniasCharges(
        parentId: UUID,
        referenceMonth: String,
        invoice: Invoice,
        lineItems: MutableList<InvoiceLineItem>,
    ) {
        coloniasEnrollmentService.listByParent(parentId)
            .filter { it.billingMonth == referenceMonth }
            // Never bill waitlisted (not a secured spot) or cancelled enrollments.
            .filter { !it.waitlisted && it.status != pt.adcca.model.ColoniasEnrollmentStatus.CANCELLED }
            .forEach { enrollment -> lineItems.add(coloniasLineItem(invoice, enrollment)) }
    }
}
