package pt.adcca.service

import java.time.Clock
import java.time.LocalDate
import java.util.UUID
import org.slf4j.LoggerFactory
import org.springframework.context.ApplicationEventPublisher
import org.springframework.stereotype.Service
import org.springframework.transaction.annotation.Transactional
import pt.adcca.error.BadRequestException
import pt.adcca.error.ConflictException
import pt.adcca.error.Messages
import pt.adcca.error.NotFoundException
import pt.adcca.model.ColoniasEnrollment
import pt.adcca.model.ColoniasEnrollmentStatus
import pt.adcca.model.InvoiceStatus
import pt.adcca.model.Parent
import pt.adcca.repository.AthleteRepository
import pt.adcca.repository.ColoniasEditionRepository
import pt.adcca.repository.ColoniasEnrollmentRepository
import pt.adcca.repository.InvoiceLineItemRepository
import pt.adcca.repository.ParentRepository

@Service
class ColoniasEnrollmentService(
    private val invoiceLineItemRepository: InvoiceLineItemRepository,
    private val invoiceAdjustmentService: InvoiceAdjustmentService,
    private val eventPublisher: ApplicationEventPublisher,
    private val editionRepository: ColoniasEditionRepository,
    private val enrollmentRepository: ColoniasEnrollmentRepository,
    private val parentRepository: ParentRepository,
    private val athleteRepository: AthleteRepository,
    private val emailService: EmailService,
    private val capacityHelper: CapacityHelper,
    private val waitlistPromotionService: WaitlistPromotionService,
    private val refundRepository: pt.adcca.repository.CampRefundRepository,
    private val clock: Clock,
) {

    private val log = LoggerFactory.getLogger(ColoniasEnrollmentService::class.java)

    @Transactional
    fun enroll(
        editionId: UUID,
        parentId: UUID?,
        athleteId: UUID?,
        childName: String,
        childBirthDate: LocalDate,
        schoolYear: String?,
        observations: String?,
        fromPublicForm: Boolean = false,
    ): ColoniasEnrollment {
        // Lock the edition row first (and read it under the lock), so concurrent enrollments
        // serialize on the capacity check and see an admin closing it.
        val edition = editionRepository.findByIdForUpdate(editionId)
            ?: throw NotFoundException(Messages.COLONIAS_EDITION_NOT_FOUND.format(editionId))
        val athlete = athleteId?.let {
            athleteRepository.findById(it).orElseThrow { NotFoundException(Messages.ATHLETE_NOT_FOUND.format(it)) }
        }
        val year = schoolYear.trimToNull() ?: athlete?.schoolYear
        if (fromPublicForm) requirePublicSignUp(edition, year)
        val confirmedCount = enrollmentRepository
            .countByEditionIdAndWaitlistedFalseAndStatusNot(edition.id!!, ColoniasEnrollmentStatus.CANCELLED)
        val decision = capacityHelper.validateCapacity(
            isOpen = edition.isOpen,
            currentCount = confirmedCount,
            maxCapacity = edition.maxCapacity,
            waitlistEnabled = edition.waitlistEnabled,
        )
        val waitlisted = decision == CapacityDecision.WAITLIST

        // An athlete's place is billed to the athlete's EE, whoever is named.
        val parent = athlete?.parent ?: findParent(parentId)

        requireNotBooked(edition.id!!, parent.id!!, ChildIdentity.Child(athleteId, childName, childBirthDate))

        val enrollment = ColoniasEnrollment(
            edition = edition,
            athlete = athlete,
            parent = parent,
            childName = childName.trim(),
            childBirthDate = childBirthDate,
            schoolYear = year,
            amount = edition.price,
            billingMonth = BillingUtils.calculateBillingMonth(edition.startDate),
            status = ColoniasEnrollmentStatus.PENDING,
            waitlisted = waitlisted,
            observations = observations.trimToNull(),
        )

        val saved = enrollmentRepository.save(enrollment)
        capacityHelper.autoCloseIfFull(
            currentCount = enrollmentRepository
                .countByEditionIdAndWaitlistedFalseAndStatusNot(edition.id!!, ColoniasEnrollmentStatus.CANCELLED),
            maxCapacity = edition.maxCapacity,
            waitlistEnabled = edition.waitlistEnabled,
        ) {
            edition.isOpen = false
            editionRepository.save(edition)
        }

        notify(saved, if (waitlisted) ColoniasChange.WAITLISTED else ColoniasChange.CONFIRMED)
        if (!waitlisted) {
            eventPublisher.publishEvent(
                CampEnrollmentConfirmedEvent(CampProgram.COLONIAS, saved.id!!, saved.billingMonth),
            )
        }

        return saved
    }

    private fun findParent(id: UUID?): Parent {
        if (id == null) throw BadRequestException(Messages.PARENT_ID_REQUIRED)
        return parentRepository.findById(id)
            .orElseThrow { NotFoundException(Messages.PARENT_NOT_FOUND.format(id)) }
    }

    /**
     * One place per child and edition. The edition row is locked, so a form sent twice sees the first
     * place here. The same athlete counts whoever booked them; a child by name and birth date only
     * within one EE.
     */
    private fun requireNotBooked(editionId: UUID, parentId: UUID, child: ChildIdentity.Child) {
        val taken = enrollmentRepository.findByEditionId(editionId).any { place ->
            val booked = ChildIdentity.Child(place.athlete?.id, place.childName, place.childBirthDate)
            val sameAthlete = child.athleteId != null && place.athlete?.id == child.athleteId
            val sameChild = place.parent.id == parentId && ChildIdentity.same(booked, child)
            place.status != ColoniasEnrollmentStatus.CANCELLED && (sameAthlete || sameChild)
        }
        if (taken) throw ConflictException(Messages.COLONIAS_CHILD_ALREADY_ENROLLED)
    }

    /**
     * The public form books only the 3.º and 4.º ano, and only until the edition starts (Lisbon
     * time); the admin can still add a late child or make an exception.
     */
    private fun requirePublicSignUp(edition: pt.adcca.model.ColoniasEdition, schoolYear: String?) {
        if (LocalDate.now(clock).isAfter(edition.startDate)) {
            throw BadRequestException(Messages.COLONIAS_EDITION_STARTED)
        }
        if (!pt.adcca.service.parentportal.CampEligibility.coloniasYear(schoolYear)) {
            throw BadRequestException(Messages.COLONIAS_SCHOOL_YEAR)
        }
    }

    @Transactional(readOnly = true)
    fun findById(id: UUID): ColoniasEnrollment =
        enrollmentRepository.findById(id)
            .orElseThrow { NotFoundException(Messages.ENROLLMENT_NOT_FOUND.format(id)) }

    @Transactional
    fun updateEnrollment(
        enrollmentId: UUID,
        childName: String,
        childBirthDate: LocalDate,
        schoolYear: String?,
        observations: String?,
    ): ColoniasEnrollment {
        val enrollment = findById(enrollmentId)
        enrollment.childName = childName.trim()
        enrollment.childBirthDate = childBirthDate
        enrollment.schoolYear = schoolYear.trimToNull()
        enrollment.observations = observations.trimToNull()
        return enrollmentRepository.save(enrollment)
    }

    @Transactional
    fun cancelEnrollment(id: UUID): ColoniasEnrollment {
        val enrollment = findById(id)
        if (enrollment.status == ColoniasEnrollmentStatus.CANCELLED) {
            throw BadRequestException(Messages.ENROLLMENT_ALREADY_CANCELLED)
        }
        // Cancelling a confirmed enrollment frees a spot; cancelling a waitlisted one does not.
        val freedConfirmedSpot = !enrollment.waitlisted
        val editionId = enrollment.edition.id!!

        enrollment.status = ColoniasEnrollmentStatus.CANCELLED
        val saved = enrollmentRepository.save(enrollment)
        settleCancelledPlace(saved)

        if (freedConfirmedSpot) {
            waitlistPromotionService.promoteForColoniasEdition(editionId)
        }
        return saved
    }

    /**
     * A cancelled place leaves its unpaid invoice (lowered, or cancelled when nothing is left); what
     * was already paid for it is owed back by hand, like Férias (never account credit).
     */
    private fun settleCancelledPlace(enrollment: ColoniasEnrollment) {
        val lines = invoiceLineItemRepository.findByColoniasEnrollmentId(enrollment.id!!)
            .filter { it.invoice.status != InvoiceStatus.CANCELLED }
        val (paid, unpaid) = lines.partition { it.invoice.status == InvoiceStatus.PAID }
        // The cancellation email below is the parent's one message; no separate "Fatura anulada".
        invoiceAdjustmentService.removeChargesBeforeDeletion(unpaid, notifyCancelled = false)
        val owed = paid.sumOf { it.netAmount }
        notify(enrollment, ColoniasChange.CANCELLED, refund = owed)
        if (owed.signum() > 0) {
            refundRepository.save(
                pt.adcca.model.CampRefund(
                    coloniasEnrollment = enrollment,
                    source = pt.adcca.model.CampRefundSource.REDUCTION,
                    amount = owed,
                    reason = "Inscrição cancelada depois de paga",
                ),
            )
            log.info("Colónias place {} owes {} back by hand", enrollment.id, owed)
        }
    }

    private fun notify(place: ColoniasEnrollment, change: ColoniasChange, refund: java.math.BigDecimal? = null) {
        emailService.sendColoniasPlace(
            email = place.parent.email,
            parentName = place.parent.name,
            change = change,
            childName = place.childName,
            editionName = place.edition.name,
            startDate = place.edition.startDate,
            endDate = place.edition.endDate,
            amount = place.amount,
            billingMonth = place.billingMonth,
            refund = refund,
        )
    }

    @Transactional
    fun deleteEnrollment(id: UUID) {
        val enrollment = findById(id)
        invoiceAdjustmentService.removeChargesBeforeDeletion(invoiceLineItemRepository.findByColoniasEnrollmentId(id))
        // Like a cancellation, removing a confirmed enrollment frees a spot for the waitlist.
        val freedConfirmedSpot = !enrollment.waitlisted && enrollment.status != ColoniasEnrollmentStatus.CANCELLED
        val editionId = enrollment.edition.id!!
        enrollmentRepository.delete(enrollment)
        if (freedConfirmedSpot) {
            waitlistPromotionService.promoteForColoniasEdition(editionId)
        }
    }

    @Transactional(readOnly = true)
    fun listByEdition(editionId: UUID): List<ColoniasEnrollment> =
        enrollmentRepository.findByEditionId(editionId)

    @Transactional(readOnly = true)
    fun listByParent(parentId: UUID): List<ColoniasEnrollment> =
        enrollmentRepository.findByParentId(parentId)

    /** Confirmed places taken: excludes cancelled and waitlisted enrollments. */
    @Transactional(readOnly = true)
    fun countByEdition(editionId: UUID): Long =
        enrollmentRepository.countByEditionIdAndWaitlistedFalseAndStatusNot(
            editionId,
            ColoniasEnrollmentStatus.CANCELLED,
        )
}
