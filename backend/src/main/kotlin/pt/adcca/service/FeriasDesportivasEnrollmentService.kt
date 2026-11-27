package pt.adcca.service

import java.math.BigDecimal
import java.time.Instant
import java.time.LocalDate
import java.time.format.DateTimeFormatter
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
@Suppress("TooManyFunctions")
class FeriasDesportivasEnrollmentService(
    private val invoiceLineItemRepository: InvoiceLineItemRepository,
    private val invoiceAdjustmentService: InvoiceAdjustmentService,
    private val eventPublisher: ApplicationEventPublisher,
    private val enrollmentRepository: FeriasDesportivasEnrollmentRepository,
    private val editionRepository: FeriasDesportivasEditionRepository,
    private val parentRepository: ParentRepository,
    private val athleteRepository: AthleteRepository,
    private val availability: FeriasAvailability,
    private val billing: FeriasBillingService,
) {

    private data class EnrollmentContext(
        val edition: FeriasDesportivasEdition,
        val parent: Parent,
        val athlete: Athlete?,
    )

    private fun resolveEnrollmentContext(editionId: UUID, parentId: UUID, athleteId: UUID?): EnrollmentContext {
        // Locked so concurrent bookings serialize on the per-day capacity check.
        val edition = editionRepository.findByIdForUpdate(editionId)
            ?: throw NotFoundException(Messages.FERIAS_EDITION_NOT_FOUND.format(editionId))
        if (!edition.isOpen) throw BadRequestException(Messages.ENROLLMENTS_CLOSED)

        val parent = parentRepository.findById(parentId)
            .orElseThrow { NotFoundException(Messages.PARENT_NOT_FOUND.format(parentId)) }

        val athlete = athleteId?.let {
            athleteRepository.findById(it).orElseThrow { NotFoundException(Messages.ATHLETE_NOT_FOUND.format(it)) }
        }

        return EnrollmentContext(edition, parent, athlete)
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

    /** With no waiting list, an edition closes once every one of its open days is full. */
    private fun autoCloseFeriasIfFull(edition: FeriasDesportivasEdition) {
        if (edition.waitlistEnabled || !availability.everyDayFull(edition)) return
        edition.isOpen = false
        editionRepository.save(edition)
    }

    /**
     * Books [selectedDays] of an edition for a child. A child has one booking per edition: a child
     * already booked by this parent gets the new days added to that booking, repriced as a whole; a
     * child booked by another guardian is refused. Days with no place left go to the child's
     * waitlisted booking when the edition has a waiting list, and are refused otherwise. The public
     * form ([fromPublicForm]) can only book from tomorrow on.
     */
    @Transactional
    @Suppress("LongParameterList")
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
        fromPublicForm: Boolean = false,
    ): FeriasBookingResult {
        val (edition, parent, athlete) = resolveEnrollmentContext(editionId, parentId, athleteId)
        // A day listed twice is still one day.
        val days = selectedDays.distinct()
        validateRequest(edition, days, childBirthDate, fromPublicForm)

        val nif = childNif?.trim()?.ifBlank { null } ?: athlete?.nif
        val child = ChildIdentity.Child(athleteId, childName, childBirthDate)
        val (existing, waitingBefore) = childBookings(edition, child, nif, parentId)
        val booked = (existing?.days().orEmpty() + waitingBefore?.days().orEmpty()).toSet()
        val newDays = days.filter { it !in booked }
        if (newDays.isEmpty()) throw ConflictException(Messages.CAMP_CHILD_ALREADY_ENROLLED)
        val full = fullDaysOrRefuse(edition, newDays)
        val free = newDays - full.toSet()

        fun newBooking(waitlisted: Boolean) = FeriasDesportivasEnrollment(
            edition = edition,
            athlete = athlete,
            parent = parent,
            childName = childName.trim(),
            childBirthDate = childBirthDate,
            childNif = nif,
            isAdccaAthlete = isAdccaAthlete,
            totalAmount = BigDecimal.ZERO,
            billingMonth = BillingUtils.calculateBillingMonth(edition.startDate),
            waitlisted = waitlisted,
            observations = observations?.trim()?.ifBlank { null },
        ).also { snapshotPrices(it, edition) }

        val confirmed = if (free.isEmpty()) existing else (existing ?: newBooking(waitlisted = false))
        val waiting = if (full.isEmpty()) waitingBefore else (waitingBefore ?: newBooking(waitlisted = true))
        confirmed?.takeIf { free.isNotEmpty() }?.let { addDays(it, free, observations, healthDeclared) }
        waiting?.takeIf { full.isNotEmpty() }?.let { addDays(it, full, observations, healthDeclared) }
        val saved = listOfNotNull(confirmed.takeIf { free.isNotEmpty() }, waiting.takeIf { full.isNotEmpty() })
            .map { enrollmentRepository.saveAndFlush(it) }
        autoCloseFeriasIfFull(edition)
        // Billed and emailed after commit: one email covering the confirmed and the waiting days.
        eventPublisher.publishEvent(
            FeriasBookingChangedEvent(
                saved.map { it.id!! },
                if (booked.isNotEmpty()) FeriasChange.CHANGED else FeriasChange.CONFIRMED,
            ),
        )
        return FeriasBookingResult(
            confirmed = confirmed,
            waitlisted = waiting,
            addedDays = free.sorted(),
            waitlistedDays = full,
            merged = booked.isNotEmpty(),
        )
    }

    private fun validateRequest(
        edition: FeriasDesportivasEdition,
        days: List<LocalDate>,
        childBirthDate: LocalDate,
        fromPublicForm: Boolean,
    ) {
        if (days.isEmpty()) throw BadRequestException(Messages.FERIAS_EDITION_TIMEFRAME)
        requireEligibleAge(childBirthDate, edition.startDate)
        validateSelectedDays(days, edition)
        if (fromPublicForm && days.any { !it.isAfter(LocalDate.now()) }) {
            throw BadRequestException(Messages.FERIAS_DAY_TOO_LATE)
        }
    }

    /**
     * The child's live confirmed and waitlisted bookings in the edition. A child booked by another
     * guardian is refused: one booking per child, billed to one EE.
     */
    private fun childBookings(
        edition: FeriasDesportivasEdition,
        child: ChildIdentity.Child,
        nif: String?,
        parentId: UUID,
    ): Pair<FeriasDesportivasEnrollment?, FeriasDesportivasEnrollment?> {
        val mine = enrollmentRepository.findByEditionId(edition.id!!)
            .filter { it.status != FeriasDesportivasEnrollmentStatus.CANCELLED && sameChild(it, child, nif, parentId) }
        if (mine.any { it.parent.id != parentId }) throw ConflictException(Messages.FERIAS_CHILD_OTHER_GUARDIAN)
        return mine.firstOrNull { !it.waitlisted } to mine.firstOrNull { it.waitlisted }
    }

    /** The [days] with no place left; refused outright when the edition has no waiting list. */
    private fun fullDaysOrRefuse(edition: FeriasDesportivasEdition, days: List<LocalDate>): List<LocalDate> {
        val full = availability.fullDays(edition, days)
        if (full.isNotEmpty() && !edition.waitlistEnabled) {
            val list = full.joinToString(", ") { it.format(DAY_FORMAT) }
            throw BadRequestException(Messages.FERIAS_DAYS_FULL.format(list))
        }
        return full
    }

    /** One child whoever booked them: the same athlete, the same NIF, or (same parent) name and birth date. */
    private fun sameChild(
        booking: FeriasDesportivasEnrollment,
        child: ChildIdentity.Child,
        nif: String?,
        parentId: UUID,
    ): Boolean {
        if (child.athleteId != null && booking.athlete?.id == child.athleteId) return true
        if (nif != null && (booking.childNif ?: booking.athlete?.nif) == nif) return true
        val booked = ChildIdentity.Child(booking.athlete?.id, booking.childName, booking.childBirthDate)
        return booking.parent.id == parentId && ChildIdentity.same(booked, child)
    }

    private fun addDays(
        booking: FeriasDesportivasEnrollment,
        days: List<LocalDate>,
        observations: String?,
        healthDeclared: Boolean,
    ) {
        booking.selectedDays = (booking.days() + days).distinct().sorted().map { it.toString() }
        if (healthDeclared) booking.healthDeclaredAt = Instant.now()
        val note = observations?.trim()?.ifBlank { null }
        if (booking.id != null && note != null && booking.observations?.contains(note) != true) {
            booking.observations = listOfNotNull(booking.observations, note).joinToString("\n")
        }
        reprice(booking)
    }

    /** Prices the booking's days at the rates it was booked at. */
    internal fun reprice(booking: FeriasDesportivasEnrollment) {
        val quote = quoteOf(booking)
        booking.totalAmount = quote.total
        booking.selectedTiers = quote.tiers
    }

    private fun quoteOf(booking: FeriasDesportivasEnrollment): FeriasQuote =
        FeriasPricing.quote(FeriasCalendar.openDays(booking.edition), booking.days(), pricesOf(booking))

    /** The rates the booking was made at, or the edition's current ones for a booking older than the snapshot. */
    private fun pricesOf(booking: FeriasDesportivasEnrollment): FeriasPrices {
        if (booking.pricePerDay == null) snapshotPrices(booking, booking.edition)
        return FeriasPrices(day = booking.pricePerDay!!, week = booking.pricePerWeek, edition = booking.pricePerEdition)
    }

    private fun snapshotPrices(booking: FeriasDesportivasEnrollment, edition: FeriasDesportivasEdition) {
        val prices = ratePrices(edition, booking.isAdccaAthlete)
        booking.pricePerDay = prices.day
        booking.pricePerWeek = prices.week
        booking.pricePerEdition = prices.edition
    }

    /** The edition's current rates for an athlete or anyone else. */
    private fun ratePrices(edition: FeriasDesportivasEdition, athlete: Boolean) = FeriasPrices(
        day = (if (athlete) edition.pricePerDayAthlete else edition.pricePerDayNonAthlete)
            ?: throw BadRequestException(Messages.FERIAS_DAY_PRICE_MISSING),
        week = if (athlete) edition.pricePerWeekAthlete else edition.pricePerWeekNonAthlete,
        edition = if (athlete) edition.pricePerEditionAthlete else edition.pricePerEditionNonAthlete,
    )

    /**
     * Moves waitlisted days that now have a place into the child's confirmed booking, oldest waiting
     * booking first. A waiting booking left with no days is cancelled. Never demotes.
     */
    @Transactional
    fun promoteFromWaitlist(editionId: UUID): Int {
        val edition = editionRepository.findByIdForUpdate(editionId) ?: return 0
        var promoted = 0
        enrollmentRepository.findByEditionIdAndWaitlistedTrueOrderByCreatedAtAsc(editionId)
            .filter { it.status != FeriasDesportivasEnrollmentStatus.CANCELLED }
            .forEach { waiting ->
                val free = waiting.days() - availability.fullDays(edition, waiting.days()).toSet()
                if (free.isEmpty()) return@forEach
                val confirmed = enrollmentRepository.findByEditionIdAndParentId(editionId, waiting.parent.id!!)
                    .firstOrNull {
                        !it.waitlisted && it.status != FeriasDesportivasEnrollmentStatus.CANCELLED &&
                            sameChild(it, waiting.child(), waiting.childNif, waiting.parent.id!!)
                    }
                    ?: FeriasDesportivasEnrollment(
                        edition = edition,
                        athlete = waiting.athlete,
                        parent = waiting.parent,
                        childName = waiting.childName,
                        childBirthDate = waiting.childBirthDate,
                        childNif = waiting.childNif,
                        isAdccaAthlete = waiting.isAdccaAthlete,
                        totalAmount = BigDecimal.ZERO,
                        billingMonth = waiting.billingMonth,
                        observations = waiting.observations,
                        healthDeclaredAt = waiting.healthDeclaredAt,
                        pricePerDay = waiting.pricePerDay,
                        pricePerWeek = waiting.pricePerWeek,
                        pricePerEdition = waiting.pricePerEdition,
                    )
                addDays(confirmed, free, null, healthDeclared = false)
                waiting.selectedDays = (waiting.days() - free.toSet()).map { it.toString() }
                if (waiting.selectedDays.isEmpty()) {
                    waiting.status = FeriasDesportivasEnrollmentStatus.CANCELLED
                } else {
                    reprice(waiting)
                }
                enrollmentRepository.saveAndFlush(waiting)
                val saved = enrollmentRepository.saveAndFlush(confirmed)
                eventPublisher.publishEvent(
                    FeriasBookingChangedEvent(listOf(saved.id!!, waiting.id!!), FeriasChange.PROMOTED),
                )
                promoted++
            }
        return promoted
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

    // --- Admin changes ---

    /** What changing the booking's days (and rate) would cost or give back, without changing it. */
    @Transactional(readOnly = true)
    fun previewChange(bookingId: UUID, days: List<LocalDate>, isAdccaAthlete: Boolean): FeriasChangePreview {
        val booking = editableBooking(bookingId)
        val newDays = days.distinct().sorted()
        validateSelectedDays(newDays, booking.edition)
        val full = availability.fullDays(booking.edition, newDays - booking.days().toSet(), excluding = booking.id)
        val sameRate = isAdccaAthlete == booking.isAdccaAthlete
        val prices = if (sameRate) pricesOf(booking) else ratePrices(booking.edition, isAdccaAthlete)
        val total = FeriasPricing.quote(FeriasCalendar.openDays(booking.edition), newDays, prices).total
        return FeriasChangePreview(payment = billing.preview(booking, total), fullDays = full)
    }

    /**
     * The admin changes a confirmed booking's days or rate: days can be added (when there is a place)
     * or removed, the whole booking is repriced, the difference billed or owed back after commit,
     * and the family emailed. Days freed go to the waiting list.
     */
    @Transactional
    fun applyChange(bookingId: UUID, days: List<LocalDate>, isAdccaAthlete: Boolean): FeriasDesportivasEnrollment {
        editionRepository.findByIdForUpdate(findById(bookingId).edition.id!!)
        val booking = editableBooking(bookingId)
        val newDays = days.distinct().sorted()
        if (newDays.isEmpty()) throw BadRequestException(Messages.FERIAS_NO_DAYS_LEFT)
        validateSelectedDays(newDays, booking.edition)
        val full = availability.fullDays(booking.edition, newDays - booking.days().toSet(), excluding = booking.id)
        if (full.isNotEmpty()) {
            throw BadRequestException(
                Messages.FERIAS_DAYS_FULL.format(full.joinToString(", ") { it.format(DAY_FORMAT) }),
            )
        }
        val freed = booking.days() - newDays.toSet()
        if (isAdccaAthlete != booking.isAdccaAthlete) {
            booking.isAdccaAthlete = isAdccaAthlete
            snapshotPrices(booking, booking.edition)
        }
        booking.selectedDays = newDays.map { it.toString() }
        reprice(booking)
        val saved = enrollmentRepository.saveAndFlush(booking)
        eventPublisher.publishEvent(FeriasBookingChangedEvent(listOf(saved.id!!), FeriasChange.CHANGED))
        if (freed.isNotEmpty()) promoteFromWaitlist(booking.edition.id!!)
        return saved
    }

    /** What cancelling the booking would give back or stop asking for. */
    @Transactional(readOnly = true)
    fun previewCancel(bookingId: UUID): FeriasPaymentPreview = billing.preview(findById(bookingId), BigDecimal.ZERO)

    private fun editableBooking(bookingId: UUID): FeriasDesportivasEnrollment {
        val booking = findById(bookingId)
        if (booking.waitlisted || booking.status == FeriasDesportivasEnrollmentStatus.CANCELLED) {
            throw BadRequestException(Messages.FERIAS_BOOKING_NOT_EDITABLE)
        }
        return booking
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
        observations: String?,
    ): FeriasDesportivasEnrollment {
        val enrollment = findById(enrollmentId)
        enrollment.childName = childName.trim()
        enrollment.childBirthDate = childBirthDate
        enrollment.childNif = childNif?.trim()?.ifBlank { null }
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
        // An unpaid invoice is reduced or cancelled; what was already paid is owed back by hand.
        eventPublisher.publishEvent(FeriasBookingChangedEvent(listOf(saved.id!!), FeriasChange.CANCELLED))

        if (freedConfirmedSpot) {
            promoteFromWaitlist(editionId)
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
            promoteFromWaitlist(editionId)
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

/** The booking's days, as dates. */
fun FeriasDesportivasEnrollment.days(): List<LocalDate> = selectedDays.map(LocalDate::parse)

private fun FeriasDesportivasEnrollment.child() = ChildIdentity.Child(athlete?.id, childName, childBirthDate)

/** What a booking request did: the child's confirmed and waitlisted bookings after it. */
data class FeriasBookingResult(
    val confirmed: FeriasDesportivasEnrollment?,
    val waitlisted: FeriasDesportivasEnrollment?,
    /** Days newly confirmed by this request. */
    val addedDays: List<LocalDate>,
    /** Days that had no place and went to the waiting list. */
    val waitlistedDays: List<LocalDate>,
    /** True when the days were added to a booking the child already had. */
    val merged: Boolean,
)

/** A change the admin is about to make: what it does to the payments, and any added day that is full. */
data class FeriasChangePreview(
    val payment: FeriasPaymentPreview,
    val fullDays: List<LocalDate>,
)
