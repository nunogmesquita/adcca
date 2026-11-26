package pt.adcca.service

import java.math.BigDecimal
import java.time.DayOfWeek
import java.time.Instant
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

private const val MIN_CHILD_AGE = 6
private const val MAX_CHILD_AGE = 13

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
    /**
     * Refuses a booking that repeats a day this child already has in the edition: the same child of
     * the same parent (by athlete, or name and birth date), or, across every parent, the same NIF.
     */
    private fun refuseRepeatedDays(
        editionId: UUID,
        parentId: UUID,
        child: ChildIdentity.Child,
        nif: String?,
        days: List<String>?,
    ) {
        fun overlaps(booking: FeriasDesportivasEnrollment) =
            booking.status != FeriasDesportivasEnrollmentStatus.CANCELLED &&
                (days == null || booking.selectedDays.isEmpty() || booking.selectedDays.any { it in days })

        val sameParent = enrollmentRepository.findByEditionIdAndParentId(editionId, parentId).any { booking ->
            val booked = ChildIdentity.Child(booking.athlete?.id, booking.childName, booking.childBirthDate)
            ChildIdentity.same(booked, child) && overlaps(booking)
        }
        val sameNif = nif != null && enrollmentRepository.findByEditionId(editionId).any { booking ->
            (booking.childNif ?: booking.athlete?.nif) == nif && overlaps(booking)
        }
        if (sameParent || sameNif) throw ConflictException(Messages.CAMP_CHILD_ALREADY_ENROLLED)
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

    /**
     * The camps are for children from 6 (1.º ano) to 13 (7.º ano), the age they turn in the year the
     * edition starts: a child turning 6 on 31 December may already come.
     */
    private fun requireEligibleAge(childBirthDate: LocalDate, editionStart: LocalDate) {
        val age = editionStart.year - childBirthDate.year
        if (age !in MIN_CHILD_AGE..MAX_CHILD_AGE) {
            throw BadRequestException(Messages.FERIAS_CHILD_AGE)
        }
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
        childNif: String? = null,
        isAdccaAthlete: Boolean,
        selectedDays: List<LocalDate>,
        observations: String?,
        healthDeclared: Boolean = false,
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

        requireEligibleAge(childBirthDate, edition.startDate)

        // Validate days are within edition range and are weekdays
        validateSelectedDays(selectedDays, edition)
        val child = ChildIdentity.Child(athleteId, childName, childBirthDate)
        val nif = childNif?.trim()?.ifBlank { null } ?: athlete?.nif
        refuseRepeatedDays(editionId, parentId, child, nif, selectedDays.map { it.toString() })

        // Calculate pricing
        val pricing = calculateDayBasedPricing(edition, selectedDays, isAdccaAthlete)

        val enrollment = FeriasDesportivasEnrollment(
            edition = edition,
            athlete = athlete,
            parent = parent,
            childName = childName.trim(),
            childBirthDate = childBirthDate,
            childNif = nif,
            isAdccaAthlete = isAdccaAthlete,
            selectedTiers = pricing.legacyTiers,
            selectedDays = selectedDays.sorted().map { it.toString() },
            totalAmount = pricing.totalAmount,
            billingMonth = BillingUtils.calculateBillingMonth(edition.startDate),
            status = FeriasDesportivasEnrollmentStatus.PENDING,
            waitlisted = waitlisted,
            observations = observations?.trim()?.ifBlank { null },
            healthDeclaredAt = if (healthDeclared) Instant.now() else null,
        )

        return persistEnrollment(enrollment) { formatDaysForEmail(selectedDays, pricing) }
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
     *   (when the edition has one; otherwise the days are charged one by one)
     * - If every weekday of the edition is selected and it has a fixed edition price, that price replaces all of it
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

        // Optional: without a week price a full week is simply the sum of its days.
        val weekPrice = if (isAdccaAthlete) edition.pricePerWeekAthlete else edition.pricePerWeekNonAthlete

        fixedEditionPricing(edition, selectedDays, isAdccaAthlete, dayPrice, weekPrice)?.let { return it }

        val weekFields = WeekFields.of(Locale.of("pt", "PT"))
        val daysByWeek = selectedDays.sorted().groupBy { it.get(weekFields.weekOfWeekBasedYear()) }

        var totalAmount = BigDecimal.ZERO
        var fullWeeks = 0
        var individualDays = 0
        val weekBreakdown = mutableListOf<WeekPricingBreakdown>()

        for ((weekNumber, daysInWeek) in daysByWeek) {
            // Find all weekdays of this ISO week that fall within the edition range
            val weekdaysInRange = getWeekdaysInEditionForWeek(weekNumber, weekFields, edition)
            val isFullWeek = weekPrice != null && weekdaysInRange.isNotEmpty() &&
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
        if (weekPrice != null && fullWeeks > 0) {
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
        if (pricing.fullEdition) {
            labels.add("Edição completa: ${pricing.totalAmount} EUR")
        }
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
        childNif: String? = null,
        isAdccaAthlete: Boolean,
        observations: String?,
    ): FeriasDesportivasEnrollment {
        val enrollment = findById(enrollmentId)
        enrollment.childName = childName.trim()
        enrollment.childBirthDate = childBirthDate
        enrollment.childNif = childNif?.trim()?.ifBlank { null }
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

/** The edition's fixed price when every one of its weekdays is selected, else null. */
private fun fixedEditionPricing(
    edition: FeriasDesportivasEdition,
    selectedDays: List<LocalDate>,
    isAdccaAthlete: Boolean,
    dayPrice: BigDecimal,
    weekPrice: BigDecimal?,
): DayBasedPricingResult? {
    val price = (if (isAdccaAthlete) edition.pricePerEditionAthlete else edition.pricePerEditionNonAthlete)
        ?: return null
    if (selectedDays.toSet() != weekdaysOf(edition)) return null
    return DayBasedPricingResult(
        totalAmount = price,
        fullWeeks = 0,
        individualDays = 0,
        dayPrice = dayPrice,
        weekPrice = weekPrice,
        legacyTiers = listOf(
            SelectedTier(tierId = "edition", label = "Edição completa", quantity = 1, unitPrice = price),
        ),
        weekBreakdown = emptyList(),
        fullEdition = true,
    )
}

/** Every weekday (Mon-Fri) of the edition. */
private fun weekdaysOf(edition: FeriasDesportivasEdition): Set<LocalDate> =
    generateSequence(edition.startDate) { it.plusDays(1) }
        .takeWhile { !it.isAfter(edition.endDate) }
        .filter { it.dayOfWeek != DayOfWeek.SATURDAY && it.dayOfWeek != DayOfWeek.SUNDAY }
        .toSet()

data class DayBasedPricingResult(
    val totalAmount: BigDecimal,
    val fullWeeks: Int,
    val individualDays: Int,
    val dayPrice: BigDecimal,
    val weekPrice: BigDecimal?,
    val legacyTiers: List<SelectedTier>,
    val weekBreakdown: List<WeekPricingBreakdown>,
    val fullEdition: Boolean = false,
)

data class WeekPricingBreakdown(
    val weekNumber: Int,
    val days: List<LocalDate>,
    val isFullWeek: Boolean,
    val amount: BigDecimal,
)
