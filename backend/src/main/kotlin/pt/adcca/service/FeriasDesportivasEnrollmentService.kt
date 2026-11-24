package pt.adcca.service

import java.math.BigDecimal
import java.time.DayOfWeek
import java.time.LocalDate
import java.time.format.DateTimeFormatter
import java.time.temporal.WeekFields
import java.util.Locale
import java.util.UUID
import org.springframework.context.ApplicationEventPublisher
import org.springframework.stereotype.Service
import org.springframework.transaction.annotation.Transactional
import pt.adcca.error.BadRequestException
import pt.adcca.error.ConflictException
import pt.adcca.error.Messages
import pt.adcca.error.NotFoundException
import pt.adcca.model.Athlete
import pt.adcca.model.FeriasDesportivasEdition
import pt.adcca.model.FeriasDesportivasEnrollment
import pt.adcca.model.FeriasDesportivasEnrollmentStatus
import pt.adcca.model.Parent
import pt.adcca.model.SelectedTier
import pt.adcca.repository.AthleteRepository
import pt.adcca.repository.FeriasDesportivasEditionRepository
import pt.adcca.repository.FeriasDesportivasEnrollmentRepository
import pt.adcca.repository.InvoiceLineItemRepository
import pt.adcca.repository.ParentRepository

@Service
class FeriasDesportivasEnrollmentService(
    private val invoiceLineItemRepository: InvoiceLineItemRepository,
    private val invoiceAdjustmentService: InvoiceAdjustmentService,
    private val eventPublisher: ApplicationEventPublisher,
    private val enrollmentRepository: FeriasDesportivasEnrollmentRepository,
    private val editionRepository: FeriasDesportivasEditionRepository,
    private val parentRepository: ParentRepository,
    private val athleteRepository: AthleteRepository,
    private val emailService: EmailService,
    private val capacityHelper: CapacityHelper,
    private val waitlistPromotionService: WaitlistPromotionService,
) {

    private data class EnrollmentContext(
        val edition: FeriasDesportivasEdition,
        val parent: Parent,
        val athlete: Athlete?,
        val waitlisted: Boolean,
    )

    /**
     * Refuses a booking for a child who already has a live booking of this edition on any of [days]
     * (any booking at all when [days] is null, the legacy tier form). The edition row is locked by
     * [resolveEnrollmentContext], so a form sent twice sees the first booking. Other days may be added.
     */
    private fun refuseRepeatedDays(editionId: UUID, parentId: UUID, child: ChildIdentity.Child, days: List<String>?) {
        val repeated = enrollmentRepository.findByEditionIdAndParentId(editionId, parentId).any { booking ->
            val booked = ChildIdentity.Child(booking.athlete?.id, booking.childName, booking.childBirthDate)
            booking.status != FeriasDesportivasEnrollmentStatus.CANCELLED &&
                ChildIdentity.same(booked, child) &&
                (days == null || booking.selectedDays.isEmpty() || booking.selectedDays.any { it in days })
        }
        if (repeated) throw ConflictException(Messages.CAMP_CHILD_ALREADY_ENROLLED)
    }

    private fun resolveEnrollmentContext(editionId: UUID, parentId: UUID, athleteId: UUID?): EnrollmentContext {
        val edition = editionRepository.findById(editionId)
            .orElseThrow { NotFoundException(Messages.FERIAS_EDITION_NOT_FOUND.format(editionId)) }
        // Lock the edition row so concurrent enrollments serialize on the capacity check.
        editionRepository.findByIdForUpdate(editionId)

        val confirmedCount = enrollmentRepository
            .countByEditionIdAndWaitlistedFalseAndStatusNot(editionId, FeriasDesportivasEnrollmentStatus.CANCELLED)
        val decision = capacityHelper.validateCapacity(
            isOpen = edition.isOpen,
            currentCount = confirmedCount,
            maxCapacity = edition.maxCapacity,
            waitlistEnabled = edition.waitlistEnabled,
        )

        val parent = parentRepository.findById(parentId)
            .orElseThrow { NotFoundException(Messages.PARENT_NOT_FOUND.format(parentId)) }

        val athlete = athleteId?.let {
            athleteRepository.findById(it).orElseThrow { NotFoundException(Messages.ATHLETE_NOT_FOUND.format(it)) }
        }

        return EnrollmentContext(edition, parent, athlete, waitlisted = decision == CapacityDecision.WAITLIST)
    }

    private fun autoCloseFeriasIfFull(edition: FeriasDesportivasEdition) {
        capacityHelper.autoCloseIfFull(
            currentCount = enrollmentRepository
                .countByEditionIdAndWaitlistedFalseAndStatusNot(
                    edition.id!!,
                    FeriasDesportivasEnrollmentStatus.CANCELLED,
                ),
            maxCapacity = edition.maxCapacity,
            waitlistEnabled = edition.waitlistEnabled,
        ) {
            edition.isOpen = false
            editionRepository.save(edition)
        }
    }

    /**
     * New day-based enrollment. Parents select specific dates; pricing is computed automatically.
     * If all 5 weekdays of an ISO week are selected, the weekly rate applies for that week.
     * Otherwise, individual days are charged at the daily rate.
     */
    @Transactional
    fun enrollWithDays(
        editionId: UUID,
        parentId: UUID,
        athleteId: UUID?,
        childName: String,
        childBirthDate: LocalDate,
        isAdccaAthlete: Boolean,
        selectedDays: List<LocalDate>,
        observations: String?,
    ): FeriasDesportivasEnrollment {
        val ctx = resolveEnrollmentContext(editionId, parentId, athleteId)
        val edition = ctx.edition
        val parent = ctx.parent
        val athlete = ctx.athlete
        val waitlisted = ctx.waitlisted
        // A day listed twice is still one day.
        val selectedDays = selectedDays.distinct()

        if (selectedDays.isEmpty()) {
            throw BadRequestException(Messages.FERIAS_EDITION_TIMEFRAME)
        }

        // Validate days are within edition range and are weekdays
        validateSelectedDays(selectedDays, edition)
        val child = ChildIdentity.Child(athleteId, childName, childBirthDate)
        refuseRepeatedDays(editionId, parentId, child, selectedDays.map { it.toString() })

        // Calculate pricing
        val pricing = calculateDayBasedPricing(edition, selectedDays, isAdccaAthlete)

        val enrollment = FeriasDesportivasEnrollment(
            edition = edition,
            athlete = athlete,
            parent = parent,
            childName = childName.trim(),
            childBirthDate = childBirthDate,
            isAdccaAthlete = isAdccaAthlete,
            selectedTiers = pricing.legacyTiers,
            selectedDays = selectedDays.sorted().map { it.toString() },
            totalAmount = pricing.totalAmount,
            billingMonth = BillingUtils.calculateBillingMonth(edition.startDate),
            status = FeriasDesportivasEnrollmentStatus.PENDING,
            waitlisted = waitlisted,
            observations = observations?.trim()?.ifBlank { null },
        )

        return persistEnrollment(enrollment) { formatDaysForEmail(selectedDays, pricing) }
    }

    /**
     * Legacy tier-based enrollment (kept for backward compatibility).
     */
    @Transactional
    fun enroll(
        editionId: UUID,
        parentId: UUID,
        athleteId: UUID?,
        childName: String,
        childBirthDate: LocalDate,
        isAdccaAthlete: Boolean,
        selectedTiers: List<TierSelection>,
        observations: String?,
    ): FeriasDesportivasEnrollment {
        val ctx = resolveEnrollmentContext(editionId, parentId, athleteId)
        val edition = ctx.edition
        val parent = ctx.parent
        val athlete = ctx.athlete
        val waitlisted = ctx.waitlisted

        if (selectedTiers.isEmpty()) {
            throw BadRequestException(Messages.FERIAS_EDITION_TIMEFRAME)
        }
        refuseRepeatedDays(editionId, parentId, ChildIdentity.Child(athleteId, childName, childBirthDate), days = null)

        val resolvedTiers = resolveTiers(edition, selectedTiers, isAdccaAthlete)
        val totalAmount = resolvedTiers.sumOf { it.unitPrice.multiply(BigDecimal(it.quantity)) }

        val enrollment = FeriasDesportivasEnrollment(
            edition = edition,
            athlete = athlete,
            parent = parent,
            childName = childName.trim(),
            childBirthDate = childBirthDate,
            isAdccaAthlete = isAdccaAthlete,
            selectedTiers = resolvedTiers,
            totalAmount = totalAmount,
            billingMonth = BillingUtils.calculateBillingMonth(edition.startDate),
            status = FeriasDesportivasEnrollmentStatus.PENDING,
            waitlisted = waitlisted,
            observations = observations?.trim()?.ifBlank { null },
        )

        return persistEnrollment(enrollment) { resolvedTiers.map { tier -> "${tier.label} x${tier.quantity}" } }
    }

    /**
     * Persists the enrollment, auto-closes the edition if full, and sends the confirmation email
     * for confirmed (non-waitlisted) enrollments. Waitlisted enrollments are notified on promotion.
     */
    private fun persistEnrollment(
        enrollment: FeriasDesportivasEnrollment,
        emailLabels: () -> List<String>,
    ): FeriasDesportivasEnrollment {
        val saved = enrollmentRepository.save(enrollment)
        autoCloseFeriasIfFull(enrollment.edition)

        if (!enrollment.waitlisted) {
            emailService.sendFeriasConfirmation(
                enrollment.parent.email,
                enrollment.parent.name,
                enrollment.childName,
                enrollment.edition.name,
                emailLabels(),
            )
            eventPublisher.publishEvent(
                CampEnrollmentConfirmedEvent(CampProgram.FERIAS, saved.id!!, saved.billingMonth),
            )
        }

        return saved
    }

    // --- Pricing Logic ---

    private fun validateSelectedDays(days: List<LocalDate>, edition: FeriasDesportivasEdition) {
        for (day in days) {
            if (day.isBefore(edition.startDate) || day.isAfter(edition.endDate)) {
                throw BadRequestException(
                    "O dia $day está fora do período da edição (${edition.startDate} - ${edition.endDate})",
                )
            }
            if (day.dayOfWeek == DayOfWeek.SATURDAY || day.dayOfWeek == DayOfWeek.SUNDAY) {
                throw BadRequestException("O dia $day é fim de semana e não pode ser selecionado")
            }
        }
    }

    /**
     * Calculates pricing based on selected days:
     * - Groups days by ISO week
     * - If all 5 weekdays (Mon-Fri) of a week are selected AND within the edition range, apply weekly rate
     * - Otherwise, apply daily rate for each day in that week
     */
    internal fun calculateDayBasedPricing(
        edition: FeriasDesportivasEdition,
        selectedDays: List<LocalDate>,
        isAdccaAthlete: Boolean,
    ): DayBasedPricingResult {
        val dayPrice = if (isAdccaAthlete) {
            edition.pricePerDayAthlete
                ?: throw BadRequestException("Preço por dia não configurado para esta edição")
        } else {
            edition.pricePerDayNonAthlete
                ?: throw BadRequestException("Preço por dia não configurado para esta edição")
        }

        val weekPrice = if (isAdccaAthlete) {
            edition.pricePerWeekAthlete
                ?: throw BadRequestException("Preço por semana não configurado para esta edição")
        } else {
            edition.pricePerWeekNonAthlete
                ?: throw BadRequestException("Preço por semana não configurado para esta edição")
        }

        val weekFields = WeekFields.of(Locale.of("pt", "PT"))
        val daysByWeek = selectedDays.sorted().groupBy { it.get(weekFields.weekOfWeekBasedYear()) }

        var totalAmount = BigDecimal.ZERO
        var fullWeeks = 0
        var individualDays = 0
        val weekBreakdown = mutableListOf<WeekPricingBreakdown>()

        for ((weekNumber, daysInWeek) in daysByWeek) {
            // Find all weekdays of this ISO week that fall within the edition range
            val weekdaysInRange = getWeekdaysInEditionForWeek(weekNumber, weekFields, edition)
            val isFullWeek = weekdaysInRange.isNotEmpty() &&
                daysInWeek.sorted() == weekdaysInRange.sorted()

            if (isFullWeek) {
                totalAmount = totalAmount.add(weekPrice)
                fullWeeks++
                weekBreakdown.add(WeekPricingBreakdown(weekNumber, daysInWeek, true, weekPrice))
            } else {
                val weekTotal = dayPrice.multiply(BigDecimal(daysInWeek.size))
                totalAmount = totalAmount.add(weekTotal)
                individualDays += daysInWeek.size
                weekBreakdown.add(WeekPricingBreakdown(weekNumber, daysInWeek, false, weekTotal))
            }
        }

        // Build legacy tiers for backward compat display
        val legacyTiers = mutableListOf<SelectedTier>()
        if (fullWeeks > 0) {
            legacyTiers.add(
                SelectedTier(tierId = "week", label = "Semana completa", quantity = fullWeeks, unitPrice = weekPrice),
            )
        }
        if (individualDays > 0) {
            legacyTiers.add(
                SelectedTier(tierId = "day", label = "Dia avulso", quantity = individualDays, unitPrice = dayPrice),
            )
        }

        return DayBasedPricingResult(
            totalAmount = totalAmount,
            fullWeeks = fullWeeks,
            individualDays = individualDays,
            dayPrice = dayPrice,
            weekPrice = weekPrice,
            legacyTiers = legacyTiers,
            weekBreakdown = weekBreakdown,
        )
    }

    /**
     * Given a week number, find all weekdays (Mon-Fri) that fall within the edition date range.
     */
    private fun getWeekdaysInEditionForWeek(
        weekNumber: Int,
        weekFields: WeekFields,
        edition: FeriasDesportivasEdition,
    ): List<LocalDate> {
        val result = mutableListOf<LocalDate>()
        var date = edition.startDate
        while (!date.isAfter(edition.endDate)) {
            if (date.get(weekFields.weekOfWeekBasedYear()) == weekNumber &&
                date.dayOfWeek != DayOfWeek.SATURDAY &&
                date.dayOfWeek != DayOfWeek.SUNDAY
            ) {
                result.add(date)
            }
            date = date.plusDays(1)
        }
        return result
    }

    private fun formatDaysForEmail(days: List<LocalDate>, pricing: DayBasedPricingResult): List<String> {
        val formatter = DateTimeFormatter.ofPattern("EEE d MMM", Locale.of("pt", "PT"))
        val labels = mutableListOf<String>()
        if (pricing.fullWeeks > 0) {
            labels.add("${pricing.fullWeeks} semana(s) completa(s): ${pricing.weekPrice} EUR/semana")
        }
        if (pricing.individualDays > 0) {
            labels.add("${pricing.individualDays} dia(s) avulso(s): ${pricing.dayPrice} EUR/dia")
        }
        labels.add("Dias: ${days.sorted().joinToString(", ") { it.format(formatter) }}")
        labels.add("Total: ${pricing.totalAmount} EUR")
        return labels
    }

    // --- Legacy tier resolution ---

    private fun resolveTiers(
        edition: FeriasDesportivasEdition,
        selectedTiers: List<TierSelection>,
        isAdccaAthlete: Boolean,
    ): List<SelectedTier> {
        val tierMap = edition.priceTiers.associateBy { it.id.toString() }
        return selectedTiers.map { sel ->
            val tier = tierMap[sel.tierId]
                ?: throw BadRequestException(Messages.FERIAS_PERIOD_NOT_FOUND.format(sel.tierId))
            val unitPrice = if (isAdccaAthlete) tier.priceAthlete else tier.priceNonAthlete
            SelectedTier(
                tierId = tier.id.toString(),
                label = tier.label,
                quantity = sel.quantity,
                unitPrice = unitPrice,
            )
        }
    }

    // --- Read / Update / Delete ---

    @Transactional(readOnly = true)
    fun listByEdition(editionId: UUID): List<FeriasDesportivasEnrollment> =
        enrollmentRepository.findByEditionId(editionId)

    @Transactional(readOnly = true)
    fun findById(enrollmentId: UUID): FeriasDesportivasEnrollment =
        enrollmentRepository.findById(enrollmentId)
            .orElseThrow { NotFoundException(Messages.FERIAS_ENROLLMENT_NOT_FOUND.format(enrollmentId)) }

    @Transactional
    fun updateEnrollment(
        enrollmentId: UUID,
        childName: String,
        childBirthDate: LocalDate,
        isAdccaAthlete: Boolean,
        observations: String?,
    ): FeriasDesportivasEnrollment {
        val enrollment = findById(enrollmentId)
        enrollment.childName = childName.trim()
        enrollment.childBirthDate = childBirthDate
        enrollment.isAdccaAthlete = isAdccaAthlete
        enrollment.observations = observations?.trim()?.ifBlank { null }
        return enrollmentRepository.save(enrollment)
    }

    @Transactional
    fun cancelEnrollment(enrollmentId: UUID): FeriasDesportivasEnrollment {
        val enrollment = findById(enrollmentId)
        if (enrollment.status == FeriasDesportivasEnrollmentStatus.CANCELLED) {
            throw BadRequestException(Messages.ENROLLMENT_ALREADY_CANCELLED)
        }
        // Cancelling a confirmed enrollment frees a spot; cancelling a waitlisted one does not.
        val freedConfirmedSpot = !enrollment.waitlisted
        val editionId = enrollment.edition.id!!

        enrollment.status = FeriasDesportivasEnrollmentStatus.CANCELLED
        val saved = enrollmentRepository.save(enrollment)

        if (freedConfirmedSpot) {
            waitlistPromotionService.promoteForFeriasEdition(editionId)
        }
        return saved
    }

    @Transactional
    fun deleteEnrollment(enrollmentId: UUID) {
        val enrollment = enrollmentRepository.findById(enrollmentId)
            .orElseThrow { NotFoundException(Messages.FERIAS_ENROLLMENT_NOT_FOUND.format(enrollmentId)) }
        invoiceAdjustmentService.removeChargesBeforeDeletion(
            invoiceLineItemRepository.findByFeriasDesportivasEnrollmentId(enrollmentId),
        )
        // Like a cancellation, removing a confirmed enrollment frees a spot for the waitlist.
        val freedConfirmedSpot = !enrollment.waitlisted &&
            enrollment.status != FeriasDesportivasEnrollmentStatus.CANCELLED
        val editionId = enrollment.edition.id!!
        enrollmentRepository.delete(enrollment)
        if (freedConfirmedSpot) {
            waitlistPromotionService.promoteForFeriasEdition(editionId)
        }
    }

    @Transactional(readOnly = true)
    fun listByParent(parentId: UUID): List<FeriasDesportivasEnrollment> =
        enrollmentRepository.findByParentId(parentId)

    @Transactional(readOnly = true)
    fun listByParentAndMonth(parentId: UUID, billingMonth: String): List<FeriasDesportivasEnrollment> =
        enrollmentRepository.findByParentIdAndBillingMonth(parentId, billingMonth)

    /** Confirmed places taken: excludes cancelled and waitlisted enrollments. */
    @Transactional(readOnly = true)
    fun countByEdition(editionId: UUID): Long =
        enrollmentRepository.countByEditionIdAndWaitlistedFalseAndStatusNot(
            editionId,
            FeriasDesportivasEnrollmentStatus.CANCELLED,
        )
}

data class TierSelection(
    val tierId: String,
    val quantity: Int = 1,
)

data class DayBasedPricingResult(
    val totalAmount: BigDecimal,
    val fullWeeks: Int,
    val individualDays: Int,
    val dayPrice: BigDecimal,
    val weekPrice: BigDecimal,
    val legacyTiers: List<SelectedTier>,
    val weekBreakdown: List<WeekPricingBreakdown>,
)

data class WeekPricingBreakdown(
    val weekNumber: Int,
    val days: List<LocalDate>,
    val isFullWeek: Boolean,
    val amount: BigDecimal,
)
