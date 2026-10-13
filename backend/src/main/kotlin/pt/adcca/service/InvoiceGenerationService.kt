package pt.adcca.service

import java.math.BigDecimal
import java.time.YearMonth
import java.util.UUID
import org.springframework.stereotype.Service
import org.springframework.transaction.annotation.Transactional
import pt.adcca.error.Messages
import pt.adcca.error.NotFoundException
import pt.adcca.model.AssociationSettings
import pt.adcca.model.Athlete
import pt.adcca.model.Enrollment
import pt.adcca.model.EnrollmentStatus
import pt.adcca.model.EquipmentOrderStatus
import pt.adcca.model.Invoice
import pt.adcca.model.InvoiceLineItem
import pt.adcca.model.InvoiceStatus
import pt.adcca.model.LineItemType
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
    private val feriasDesportivasEnrollmentService: FeriasDesportivasEnrollmentService,
    private val coloniasEnrollmentService: ColoniasEnrollmentService,
) {

    /**
     * Generates a monthly invoice for a parent. Returns null if no charges exist.
     * Idempotent: returns existing invoice if already generated for that month.
     */
    @Transactional
    fun generateForParent(parentId: UUID, referenceMonth: String): Invoice? {
        val existing = invoiceRepository.findByParentIdAndReferenceMonthAndOffCycleFalse(parentId, referenceMonth)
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

        val lineItems = collectLineItems(parentId, referenceMonth, invoice, includeActivityFees = !feesSuspended)
        return if (lineItems.isEmpty()) null else finalizeInvoice(invoice, lineItems, parentId)
    }

    /**
     * Generates an off-cycle catch-up invoice covering ONLY the given enrollment's charges for
     * [referenceMonth]: its prorated join-month monthly fee plus the season's one-time initial fees
     * (insurance, annual enrollment). Used when an enrollment becomes active after the month's batch
     * run already happened, so the athlete is billed immediately on a separate document rather than
     * waiting for (and mixing into) the next month's invoice.
     *
     * Unlike [generateForParent] this is NOT keyed by parent+month, so multiple late joiners in the
     * same family each get their own invoice. Returns null if there is nothing to bill (e.g. the
     * enrollment is not active, is suspended, or prorates to zero with no initial fees due).
     */
    @Transactional
    fun generateCatchUpForEnrollment(enrollmentId: UUID, referenceMonth: String): Invoice? {
        val enrollment = enrollmentRepository.findById(enrollmentId)
            .orElseThrow { NotFoundException(Messages.ENROLLMENT_NOT_FOUND.format(enrollmentId)) }

        val athlete = enrollment.athlete
        val parent = athlete.parent
        val parentId = parent.id!!

        // Nothing to bill when the enrollment is not active, the month is off-season (outside the
        // Sept-June window), or the parent/athlete/enrollment is suspended.
        val offSeason = !BillingCalendar.billingWindow(enrollment.activity.season)
            .contains(YearMonth.parse(referenceMonth))
        val suspended = feeSuspensionService.isParentSuspended(parentId) ||
            feeSuspensionService.isAthleteSuspended(athlete.id!!) ||
            feeSuspensionService.isEnrollmentSuspended(enrollmentId)
        if (enrollment.status != EnrollmentStatus.ACTIVE || offSeason || suspended) {
            return null
        }

        val invoice = Invoice(
            parent = parent,
            referenceMonth = referenceMonth,
            grossAmount = BigDecimal.ZERO,
            netAmount = BigDecimal.ZERO,
            offCycle = true,
        )

        val settings = settingsService.getSettings()
        val activeEnrollments = enrollmentRepository.findByAthleteId(athlete.id!!)
            .filter { it.status == EnrollmentStatus.ACTIVE }
        val discountContext = feeCalculationService.resolveDiscountContext(athlete, activeEnrollments)

        val lineItems = mutableListOf<InvoiceLineItem>()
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
        addFirstMonthFees(enrollment, athlete, invoice, lineItems, forceInitialFees = true)

        return if (lineItems.isEmpty()) null else finalizeInvoice(invoice, lineItems, parentId)
    }

    /**
     * Off-cycle invoice for a single colónias/férias place confirmed after its billing month's run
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
            CampProgram.FERIAS -> {
                val enrollment = feriasDesportivasEnrollmentService.findById(event.enrollmentId)
                if (enrollment.waitlisted ||
                    enrollment.status == pt.adcca.model.FeriasDesportivasEnrollmentStatus.CANCELLED
                ) {
                    return null
                }
                enrollment.parent to { invoice: Invoice -> feriasLineItem(invoice, enrollment) }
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

    private fun coloniasLineItem(invoice: Invoice, enrollment: pt.adcca.model.ColoniasEnrollment) = InvoiceLineItem(
        invoice = invoice,
        coloniasEnrollment = enrollment,
        description = "Colónias - ${enrollment.childName}",
        amount = enrollment.amount,
        type = LineItemType.COLONIAS,
    )

    private fun feriasLineItem(invoice: Invoice, enrollment: pt.adcca.model.FeriasDesportivasEnrollment) =
        InvoiceLineItem(
            invoice = invoice,
            feriasDesportivasEnrollment = enrollment,
            description = "Férias Desportivas - ${enrollment.childName}",
            amount = enrollment.totalAmount,
            type = LineItemType.FERIAS_DESPORTIVAS,
        )

    private fun finalizeInvoice(
        invoice: Invoice,
        lineItems: List<InvoiceLineItem>,
        parentId: UUID,
    ): Invoice {
        val grossAmount = lineItems.sumOf { it.amount }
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
        addFeriasDesportivasCharges(parentId, referenceMonth, invoice, lineItems)
        addColoniasCharges(parentId, referenceMonth, invoice, lineItems)
        return lineItems
    }

    private fun addEnrollmentFees(
        parentId: UUID,
        invoice: Invoice,
        lineItems: MutableList<InvoiceLineItem>,
    ) {
        val athletes = athleteRepository.findByParentId(parentId)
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

        if (athlete.feeOverrideAmount != null && athlete.feeOverrideAmount!! > BigDecimal.ZERO) {
            addAthleteOverrideFee(athlete, enrollments, invoice, lineItems)
            return
        }

        // Use shared discount context resolution
        val discountContext = feeCalculationService.resolveDiscountContext(athlete, enrollments)

        enrollments
            .filter { !feeSuspensionService.isEnrollmentSuspended(it.id!!) }
            .forEach { enrollment ->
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
                addFirstMonthFees(enrollment, athlete, invoice, lineItems)
            }
    }

    private fun addAthleteOverrideFee(
        athlete: Athlete,
        enrollments: List<Enrollment>,
        invoice: Invoice,
        lineItems: MutableList<InvoiceLineItem>,
    ) {
        // Only charge the fixed monthly fee when at least one enrollment's season window covers this
        // month, so the override does not keep billing off-season (July/August).
        if (enrollments.any { isWithinBillingWindow(it, invoice) }) {
            lineItems.add(
                InvoiceLineItem(
                    invoice = invoice,
                    description = "Mensalidade ${athlete.name} (valor fixado)",
                    amount = athlete.feeOverrideAmount!!,
                    type = LineItemType.MONTHLY_FEE,
                ),
            )
        }
        enrollments
            .filter { !feeSuspensionService.isEnrollmentSuspended(it.id!!) }
            .forEach { addFirstMonthFees(it, athlete, invoice, lineItems) }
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
            lineItems.add(
                InvoiceLineItem(
                    invoice = invoice,
                    enrollment = enrollment,
                    description = "${enrollment.activity.sport} - ${enrollment.activity.level} (${athlete.name})",
                    amount = fee,
                    type = LineItemType.MONTHLY_FEE,
                ),
            )
        }
    }

    /**
     * Adds the season's one-time initial fees (insurance, annual enrollment) to the invoice.
     *
     * These target the season's September invoice. On the regular monthly batch they are only added
     * when [invoice]'s reference month is that September. [forceInitialFees] is the escape hatch for
     * the off-cycle catch-up invoice (see the catch-up path): an athlete who joins after September's
     * run gets their initial fees on that first catch-up invoice instead. The once-per-season keying
     * in [shouldChargeInsurance]/[shouldChargeEnrollmentFee] still prevents any double billing.
     */
    private fun addFirstMonthFees(
        enrollment: Enrollment,
        athlete: Athlete,
        invoice: Invoice,
        lineItems: MutableList<InvoiceLineItem>,
        forceInitialFees: Boolean = false,
    ) {
        if (!forceInitialFees && !isSeptemberInvoice(enrollment, invoice)) return

        val activity = enrollment.activity

        if (shouldChargeInsurance(enrollment)) {
            lineItems.add(
                InvoiceLineItem(
                    invoice = invoice,
                    enrollment = enrollment,
                    description = "Seguro - ${activity.sport} (${athlete.name})",
                    amount = activity.insuranceFee!!,
                    type = LineItemType.INSURANCE,
                ),
            )
        }

        if (shouldChargeEnrollmentFee(enrollment)) {
            lineItems.add(
                InvoiceLineItem(
                    invoice = invoice,
                    enrollment = enrollment,
                    description = "Taxa de inscrição - ${activity.sport} (${athlete.name})",
                    amount = activity.annualEnrollmentFee!!,
                    type = LineItemType.ENROLLMENT_FEE,
                ),
            )
        }
    }

    /** True when [invoice]'s reference month is the September of the enrollment's season. */
    private fun isSeptemberInvoice(enrollment: Enrollment, invoice: Invoice): Boolean =
        BillingCalendar.septemberOf(enrollment.activity.season) == YearMonth.parse(invoice.referenceMonth)

    /** True when [invoice]'s reference month falls within the enrollment season's Sept-June window. */
    private fun isWithinBillingWindow(enrollment: Enrollment, invoice: Invoice): Boolean =
        BillingCalendar.billingWindow(enrollment.activity.season)
            .contains(YearMonth.parse(invoice.referenceMonth))

    /**
     * Once-per-season charges are keyed by athlete + sport + season, so they are billed exactly
     * once per season even across re-enrollment (a new Enrollment row) and are re-billed in a new
     * season.
     */
    private fun shouldChargeInsurance(enrollment: Enrollment): Boolean {
        val activity = enrollment.activity
        return activity.insuranceFee != null &&
            activity.insuranceFee!! > BigDecimal.ZERO &&
            !invoiceLineItemRepository.existsSeasonCharge(
                athleteId = enrollment.athlete.id!!,
                sport = activity.sport,
                season = activity.season,
                type = LineItemType.INSURANCE,
            )
    }

    private fun shouldChargeEnrollmentFee(enrollment: Enrollment): Boolean {
        val activity = enrollment.activity
        return activity.annualEnrollmentFee != null &&
            activity.annualEnrollmentFee!! > BigDecimal.ZERO &&
            !invoiceLineItemRepository.existsSeasonCharge(
                athleteId = enrollment.athlete.id!!,
                sport = activity.sport,
                season = activity.season,
                type = LineItemType.ENROLLMENT_FEE,
            )
    }

    private fun addEquipmentOrders(
        parentId: UUID,
        referenceMonth: String,
        invoice: Invoice,
        lineItems: MutableList<InvoiceLineItem>,
    ) {
        equipmentOrderService.listByParentAndMonth(parentId, referenceMonth)
            .filter { it.status != EquipmentOrderStatus.CANCELLED }
            .forEach { order ->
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
    }

    private fun addFeriasDesportivasCharges(
        parentId: UUID,
        referenceMonth: String,
        invoice: Invoice,
        lineItems: MutableList<InvoiceLineItem>,
    ) {
        feriasDesportivasEnrollmentService.listByParentAndMonth(parentId, referenceMonth)
            // Never bill waitlisted (not a secured spot) or cancelled enrollments.
            .filter { !it.waitlisted && it.status != pt.adcca.model.FeriasDesportivasEnrollmentStatus.CANCELLED }
            .forEach { enrollment -> lineItems.add(feriasLineItem(invoice, enrollment)) }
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
