package pt.adcca.service

import java.time.Instant
import java.time.LocalDate
import java.time.format.DateTimeFormatter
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
            selectedTiers = pricing.tiers,
            selectedDays = selectedDays.sorted().map { it.toString() },
            totalAmount = pricing.total,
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

    /** Every day must be an open day of the edition: a weekday in its range, not a holiday, not closed. */
    private fun validateSelectedDays(days: List<LocalDate>, edition: FeriasDesportivasEdition) {
        val open = FeriasCalendar.openDays(edition).toSet()
        days.firstOrNull { it !in open }?.let { day ->
            throw BadRequestException(Messages.FERIAS_DAY_NOT_OPEN.format(day.format(DAY_FORMAT)))
        }
    }

    /** The price of [selectedDays] at the edition's current rates for an athlete or not. */
    internal fun calculateDayBasedPricing(
        edition: FeriasDesportivasEdition,
        selectedDays: List<LocalDate>,
        isAdccaAthlete: Boolean,
    ): FeriasQuote {
        val dayPrice = (if (isAdccaAthlete) edition.pricePerDayAthlete else edition.pricePerDayNonAthlete)
            ?: throw BadRequestException(Messages.FERIAS_DAY_PRICE_MISSING)
        val prices = FeriasPrices(
            day = dayPrice,
            week = if (isAdccaAthlete) edition.pricePerWeekAthlete else edition.pricePerWeekNonAthlete,
            edition = if (isAdccaAthlete) edition.pricePerEditionAthlete else edition.pricePerEditionNonAthlete,
        )
        return FeriasPricing.quote(FeriasCalendar.openDays(edition), selectedDays, prices)
    }

    private fun formatDaysForEmail(days: List<LocalDate>, pricing: FeriasQuote): List<String> {
        val formatter = DateTimeFormatter.ofPattern("EEE d MMM", Locale.of("pt", "PT"))
        val labels = mutableListOf<String>()
        if (pricing.fullEdition) {
            labels.add("Edição completa: ${pricing.total} EUR")
        }
        if (pricing.fullWeeks > 0) {
            labels.add("${pricing.fullWeeks} semana(s) completa(s): ${pricing.prices.week} EUR/semana")
        }
        if (pricing.individualDays > 0) {
            labels.add("${pricing.individualDays} dia(s) avulso(s): ${pricing.prices.day} EUR/dia")
        }
        labels.add("Dias: ${days.sorted().joinToString(", ") { it.format(formatter) }}")
        labels.add("Total: ${pricing.total} EUR")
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

private val DAY_FORMAT: DateTimeFormatter = DateTimeFormatter.ofPattern("dd/MM/yyyy")
