package pt.adcca.service

import java.util.UUID
import org.springframework.context.ApplicationEventPublisher
import org.springframework.stereotype.Service
import org.springframework.transaction.annotation.Transactional
import pt.adcca.error.BadRequestException
import pt.adcca.error.Messages
import pt.adcca.error.NotFoundException
import pt.adcca.model.FeriasDesportivasEnrollment
import pt.adcca.model.EducatorClaimStatus
import pt.adcca.model.FeriasDesportivasEnrollmentStatus
import pt.adcca.model.SiblingClaimStatus
import pt.adcca.repository.FeriasDesportivasEnrollmentRepository

/** A child the admin may link as a sibling; [linked] when already in the same sibling group. */
data class FeriasSiblingCandidate(val booking: FeriasDesportivasEnrollment, val linked: Boolean)

/**
 * The Férias sibling discount. The parent claims it on the form and gets it at once; the admin then
 * links the brothers and sisters booked in the edition (any guardian) or turns the claim down. Every
 * linked sibling gets the edition's percentage, a waitlisted one included. When a group is left with
 * one child, that child loses the discount and pays the difference.
 */
@Service
class FeriasSiblingService(
    private val enrollmentRepository: FeriasDesportivasEnrollmentRepository,
    private val eventPublisher: ApplicationEventPublisher,
) {

    /** "Child of an educator" claims made on the form, for the admin to check. */
    @Transactional(readOnly = true)
    fun pendingEducatorClaims(): List<FeriasDesportivasEnrollment> =
        enrollmentRepository.findByEducatorClaimStatus(EducatorClaimStatus.PENDING).filter(::isLive)

    /** The admin confirms the child is an educator's: the claim stops waiting. */
    @Transactional
    fun confirmEducator(bookingId: UUID): List<FeriasDesportivasEnrollment> =
        bookingsOfChild(find(bookingId)).onEach {
            it.educatorClaimStatus = EducatorClaimStatus.CONFIRMED
            enrollmentRepository.save(it)
        }

    /** The admin turns the educator claim down: the child pays without it (or with the sibling discount). */
    @Transactional
    fun rejectEducator(bookingId: UUID): List<FeriasDesportivasEnrollment> {
        val repriced = mutableListOf<FeriasDesportivasEnrollment>()
        val bookings = bookingsOfChild(find(bookingId)).onEach {
            val before = it.totalAmount
            it.educatorClaimStatus = EducatorClaimStatus.REJECTED
            it.educatorDiscount = false
            it.educatorDiscountPercent = null
            FeriasBookingPrices.reprice(it)
            enrollmentRepository.save(it)
            if (it.totalAmount.compareTo(before) != 0) repriced += it
        }
        // With the sibling discount as big, nothing changes for the family: no email.
        announce(repriced, FeriasChange.EDUCATOR_REJECTED)
        return bookings
    }

    /** Claims the admin still has to check. */
    @Transactional(readOnly = true)
    fun pendingClaims(): List<FeriasDesportivasEnrollment> =
        enrollmentRepository.findBySiblingClaimStatus(SiblingClaimStatus.PENDING).filter(::isLive)

    /**
     * The other children of the edition the admin may link [bookingId] with, its own EE's first, one
     * booking each (the confirmed one, as [siblingsOf] shows it), saying who is already linked.
     */
    @Transactional(readOnly = true)
    fun candidates(bookingId: UUID): List<FeriasSiblingCandidate> {
        val booking = find(bookingId)
        val mine = childKey(booking)
        val group = bookingsOfChild(booking).firstNotNullOfOrNull { it.siblingGroupId }
        return onePerChild(enrollmentRepository.findByEditionId(booking.edition.id!!).filter { childKey(it) != mine })
            .sortedWith(compareBy({ it.parent.id != booking.parent.id }, { it.childName }))
            .map { candidate ->
                val linked = group != null && bookingsOfChild(candidate).any { it.siblingGroupId == group }
                FeriasSiblingCandidate(candidate, linked)
            }
    }

    /** Links the child of [bookingId] with the children of [siblingIds]: all of them get the discount. */
    @Transactional
    fun link(bookingId: UUID, siblingIds: List<UUID>, announce: Boolean = true): List<FeriasDesportivasEnrollment> {
        val booking = find(bookingId)
        val edition = booking.edition
        val percent = edition.siblingDiscountPercent ?: throw BadRequestException(Messages.FERIAS_NO_SIBLING_DISCOUNT)
        val others = siblingIds.map(::find)
        if (others.isEmpty() || others.any { it.edition.id != edition.id || !isLive(it) }) {
            throw BadRequestException(Messages.FERIAS_SIBLINGS_SAME_EDITION)
        }
        val children = (listOf(booking) + others).flatMap(::bookingsOfChild)
        // Linking a child with its own other booking is not a sibling.
        if (children.distinctBy(::childKey).size < 2) throw BadRequestException(Messages.FERIAS_SIBLINGS_SAME_EDITION)
        val groupId = children.firstNotNullOfOrNull { it.siblingGroupId } ?: UUID.randomUUID()
        val group = (children + children.mapNotNull { it.siblingGroupId }.distinct().flatMap(::groupBookings))
            .filter(::isLive)
            .distinctBy { it.id }
        val changed = group.filter { member ->
            val before = member.totalAmount
            member.siblingGroupId = groupId
            member.siblingDiscount = true
            member.discountPercent = member.discountPercent ?: percent
            member.siblingClaimStatus = SiblingClaimStatus.LINKED
            FeriasBookingPrices.reprice(member)
            enrollmentRepository.save(member)
            member.totalAmount.compareTo(before) != 0
        }
        if (announce) announce(changed, FeriasChange.CHANGED) else enrollmentRepository.flush()
        return group
    }

    /** The claim is turned down: the child pays the full price, and the difference is billed. */
    @Transactional
    fun reject(bookingId: UUID): List<FeriasDesportivasEnrollment> {
        val bookings = bookingsOfChild(find(bookingId))
        val oldGroup = bookings.firstNotNullOfOrNull { it.siblingGroupId }
        val repriced = bookings.filter {
            val before = it.totalAmount
            it.siblingClaimStatus = SiblingClaimStatus.REJECTED
            dropDiscount(it)
            it.totalAmount.compareTo(before) != 0
        }
        announce(repriced, FeriasChange.SIBLING_REJECTED)
        oldGroup?.let { announce(shrink(it), FeriasChange.DISCOUNT_REMOVED) }
        return bookings
    }

    /**
     * After a child left the edition (cancelled), the siblings left alone in their group lose the
     * discount. Returns the bookings repriced, for the caller's email.
     */
    @Transactional
    fun afterLeaving(booking: FeriasDesportivasEnrollment): List<FeriasDesportivasEnrollment> {
        if (bookingsOfChild(booking).isNotEmpty()) return emptyList()
        return booking.siblingGroupId?.let(::shrink).orEmpty()
    }

    private fun shrink(groupId: UUID): List<FeriasDesportivasEnrollment> {
        val left = groupBookings(groupId).filter(::isLive)
        if (left.distinctBy(::childKey).size > 1) return emptyList()
        left.forEach(::dropDiscount)
        return left
    }

    private fun dropDiscount(booking: FeriasDesportivasEnrollment) {
        booking.siblingDiscount = false
        booking.discountPercent = null
        booking.siblingGroupId = null
        FeriasBookingPrices.reprice(booking)
        enrollmentRepository.save(booking)
    }

    private fun announce(bookings: List<FeriasDesportivasEnrollment>, change: FeriasChange) {
        if (bookings.isEmpty()) return
        enrollmentRepository.flush()
        eventPublisher.publishEvent(FeriasBookingChangedEvent(bookings.map { it.id!! }, change))
    }

    /** The child's live bookings in the edition: confirmed and waitlisted. */
    private fun bookingsOfChild(booking: FeriasDesportivasEnrollment): List<FeriasDesportivasEnrollment> {
        val key = childKey(booking)
        return enrollmentRepository.findByEditionId(booking.edition.id!!).filter { isLive(it) && childKey(it) == key }
    }

    private fun groupBookings(groupId: UUID) = enrollmentRepository.findBySiblingGroupId(groupId)

    private fun find(id: UUID) = enrollmentRepository.findById(id)
        .orElseThrow { NotFoundException(Messages.FERIAS_ENROLLMENT_NOT_FOUND.format(id)) }

    private fun isLive(booking: FeriasDesportivasEnrollment) =
        booking.status != FeriasDesportivasEnrollmentStatus.CANCELLED

    companion object {
        /**
         * One live booking per child, the confirmed one first: the candidates and the linked
         * siblings list both show a child by the same booking, so their ids can be matched.
         */
        fun onePerChild(bookings: List<FeriasDesportivasEnrollment>): List<FeriasDesportivasEnrollment> =
            bookings.filter { it.status != FeriasDesportivasEnrollmentStatus.CANCELLED }
                .sortedBy { it.waitlisted }
                .distinctBy(::childKey)

        /** One child whatever bookings they have: the athlete, else the NIF, else name and birth date. */
        fun childKey(booking: FeriasDesportivasEnrollment): String =
            booking.athlete?.id?.toString()
                ?: booking.childNif
                ?: "${ChildIdentity.normalize(booking.childName)}|${booking.childBirthDate}|${booking.parent.id}"
    }
}
