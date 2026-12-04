package pt.adcca.service

import java.time.Clock
import java.time.Duration
import java.time.Instant
import java.time.LocalDate
import java.time.LocalTime
import java.util.UUID
import org.springframework.context.ApplicationEventPublisher
import org.springframework.context.event.EventListener
import org.springframework.stereotype.Service
import org.springframework.transaction.annotation.Propagation
import org.springframework.transaction.annotation.Transactional
import pt.adcca.config.BusinessTime
import pt.adcca.error.BadRequestException
import pt.adcca.error.Messages
import pt.adcca.error.NotFoundException
import pt.adcca.model.FeriasDesportivasEnrollment
import pt.adcca.model.FeriasDesportivasEnrollmentStatus
import pt.adcca.model.FeriasOffer
import pt.adcca.model.FeriasOfferStatus
import pt.adcca.model.Parent
import pt.adcca.repository.FeriasDesportivasEditionRepository
import pt.adcca.repository.FeriasDesportivasEnrollmentRepository
import pt.adcca.repository.FeriasOfferRepository

private val OFFER_HOURS: Duration = Duration.parse("PT48H")
private val DAY_BEFORE_DEADLINE: LocalTime = LocalTime.parse("18:00")
private val MIN_TIME_TO_ANSWER: Duration = Duration.parse("PT2H")

/**
 * The Férias waiting list. When places free up, the children waiting are offered them, oldest
 * booking first, one offer per child at a time covering every freed day they wait for. The offered
 * places are held until the parent answers in the portal (accepting some days, refusing others) or
 * the offer expires: 48 hours, or 18:00 the day before the first offered day if sooner. Refused and
 * expired days leave the waiting list and go to the next child. The admin may confirm waiting days
 * directly, out of order. Offers go on while the edition is closed to new sign-ups.
 */
@Service
class FeriasWaitlistService(
    private val offerRepository: FeriasOfferRepository,
    private val enrollmentRepository: FeriasDesportivasEnrollmentRepository,
    private val editionRepository: FeriasDesportivasEditionRepository,
    private val availability: FeriasAvailability,
    private val bookingService: FeriasDesportivasEnrollmentService,
    private val siblings: FeriasSiblingService,
    private val eventPublisher: ApplicationEventPublisher,
    private val clock: Clock = Clock.system(BusinessTime.ZONE_ID),
) {

    @EventListener
    @Transactional
    fun onPlacesFreed(event: FeriasPlacesFreedEvent) {
        offerFreedPlaces(event.editionId)
    }

    /** Offers the edition's free places to the children waiting, oldest first. Returns the offers made. */
    @Transactional
    fun offerFreedPlaces(editionId: UUID): List<FeriasOffer> {
        val edition = editionRepository.findByIdForUpdate(editionId) ?: return emptyList()
        withdrawOffersOfCancelled(editionId)
        // An edition the system closed because it was full takes sign-ups again once a day has room.
        if (edition.closedWhenFull && !availability.everyDayFull(edition)) {
            edition.isOpen = true
            edition.closedWhenFull = false
            editionRepository.save(edition)
        }
        val made = mutableListOf<FeriasOffer>()
        enrollmentRepository.findByEditionIdAndWaitlistedTrueOrderByCreatedAtAsc(editionId)
            .filter { it.status != FeriasDesportivasEnrollmentStatus.CANCELLED && openOffer(it) == null }
            .forEach { waiting ->
                // Today's place is no use any more, and past days can't be offered.
                val today = LocalDate.now(clock)
                val free = (waiting.days() - availability.fullDays(edition, waiting.days()).toSet())
                    .filter { it.isAfter(today) }
                if (free.isEmpty()) return@forEach
                val offer = offerRepository.saveAndFlush(
                    FeriasOffer(
                        waitlistedEnrollment = waiting,
                        days = free.sorted().map { it.toString() },
                        expiresAt = deadline(free.min()),
                    ),
                )
                made += offer
                eventPublisher.publishEvent(FeriasBookingChangedEvent(listOf(waiting.id!!), FeriasChange.OFFERED))
            }
        return made
    }

    /** The open offer of a waiting booking, if any. */
    @Transactional(readOnly = true)
    fun openOffer(waiting: FeriasDesportivasEnrollment): FeriasOffer? =
        offerRepository.findByWaitlistedEnrollmentIdAndStatus(waiting.id!!, FeriasOfferStatus.OPEN).firstOrNull()

    /**
     * The parent answers an offer: [acceptedDays] join the child's confirmed booking (billed after
     * commit) and the other offered days leave the waiting list, going to the next child.
     */
    @Transactional
    fun answer(offerId: UUID, parent: Parent, acceptedDays: List<LocalDate>): FeriasOffer {
        val offer = lockedOffer(offerId) ?: throw NotFoundException(Messages.FERIAS_OFFER_NOT_FOUND)
        val waiting = offer.waitlistedEnrollment
        if (waiting.parent.id != parent.id) throw NotFoundException(Messages.FERIAS_OFFER_NOT_FOUND)
        if (offer.status != FeriasOfferStatus.OPEN || !offer.expiresAt.isAfter(clock.instant())) {
            throw BadRequestException(Messages.FERIAS_OFFER_CLOSED)
        }
        val offered = offer.days.map(LocalDate::parse)
        val accepted = acceptedDays.distinct().filter { it in offered }
        offer.status = FeriasOfferStatus.ANSWERED
        offer.answeredAt = clock.instant()
        offer.acceptedDays = accepted.sorted().map { it.toString() }
        offerRepository.saveAndFlush(offer)

        val changed = mutableListOf(waiting.id!!)
        if (accepted.isNotEmpty()) changed += bookingService.moveToConfirmed(waiting, accepted).id!!
        val refused = offered - accepted.toSet()
        if (refused.isNotEmpty()) bookingService.removeWaitingDays(waiting, refused)
        changed += leftTheEdition(waiting)
        eventPublisher.publishEvent(
            FeriasBookingChangedEvent(changed, if (accepted.isEmpty()) FeriasChange.CHANGED else FeriasChange.PROMOTED),
        )
        // Refused days go to the next child, and days that freed while this offer was open (which
        // skipped this child) are offered now.
        offerFreedPlaces(waiting.edition.id!!)
        return offer
    }

    /** The open offers past their deadline, for [expire] one by one. */
    @Transactional(readOnly = true)
    fun expiredOfferIds(): List<UUID> =
        offerRepository.findIdsByStatusAndExpiresAtBefore(FeriasOfferStatus.OPEN, clock.instant())

    /**
     * Ends one offer past its deadline, in its own transaction so one failing doesn't hold back the
     * others: the days leave the waiting list and go to the next child. False when it was answered
     * meanwhile.
     */
    @Transactional(propagation = Propagation.REQUIRES_NEW)
    fun expire(offerId: UUID): Boolean {
        val offer = lockedOffer(offerId)
        if (offer == null || offer.status != FeriasOfferStatus.OPEN || offer.expiresAt.isAfter(clock.instant())) {
            return false
        }
        val editionId = offer.waitlistedEnrollment.edition.id!!
        offer.status = FeriasOfferStatus.EXPIRED
        offerRepository.saveAndFlush(offer)
        val waiting = offer.waitlistedEnrollment
        bookingService.removeWaitingDays(waiting, offer.days.map(LocalDate::parse))
        val changed = listOf(waiting.id!!) + leftTheEdition(waiting)
        eventPublisher.publishEvent(FeriasBookingChangedEvent(changed, FeriasChange.OFFER_EXPIRED))
        offerFreedPlaces(editionId)
        return true
    }

    /**
     * The admin confirms a waiting booking's days directly, ahead of the queue: every one of its days
     * with a place (its own open offer's held places included) joins the confirmed booking.
     */
    @Transactional
    fun confirmDirectly(waitingId: UUID): FeriasDesportivasEnrollment {
        val waiting = enrollmentRepository.findById(waitingId)
            .orElseThrow { NotFoundException(Messages.FERIAS_ENROLLMENT_NOT_FOUND.format(waitingId)) }
        if (!waiting.waitlisted || waiting.status == FeriasDesportivasEnrollmentStatus.CANCELLED) {
            throw BadRequestException(Messages.FERIAS_NOT_WAITING)
        }
        val edition = editionRepository.findByIdForUpdate(waiting.edition.id!!)!!
        val own = openOffer(waiting)
        val free = waiting.days() - availability.fullDays(edition, waiting.days(), excludingOffer = own?.id).toSet()
        if (free.isEmpty()) throw BadRequestException(Messages.FERIAS_NO_PLACE_FOR_WAITING)
        own?.let {
            it.status = FeriasOfferStatus.WITHDRAWN
            offerRepository.saveAndFlush(it)
        }
        val confirmed = bookingService.moveToConfirmed(waiting, free)
        eventPublisher.publishEvent(
            FeriasBookingChangedEvent(listOf(confirmed.id!!, waiting.id!!), FeriasChange.PROMOTED),
        )
        if (own != null) offerFreedPlaces(edition.id!!)
        return confirmed
    }

    /** The waiting bookings of an edition, oldest first, with their open offer. */
    @Transactional(readOnly = true)
    fun waitingList(editionId: UUID): List<Pair<FeriasDesportivasEnrollment, FeriasOffer?>> =
        enrollmentRepository.findByEditionIdAndWaitlistedTrueOrderByCreatedAtAsc(editionId)
            .filter { it.status != FeriasDesportivasEnrollmentStatus.CANCELLED }
            .map { it to openOffer(it) }

    /**
     * When the offer must be answered: 48 hours from now, or 18:00 the day before [firstDay] if that
     * is sooner, but never less than a couple of hours away.
     */
    fun deadline(firstDay: LocalDate): Instant {
        val now = clock.instant()
        val dayBefore = firstDay.minusDays(1).atTime(DAY_BEFORE_DEADLINE).atZone(clock.zone).toInstant()
        return maxOf(minOf(now.plus(OFFER_HOURS), dayBefore), now.plus(MIN_TIME_TO_ANSWER))
    }

    /**
     * The offer read under its edition's lock, then its own: answers and expiry take the locks in
     * the same order, so they can't both act on an open offer.
     */
    private fun lockedOffer(offerId: UUID): FeriasOffer? {
        val editionId = offerRepository.findEditionIdById(offerId) ?: return null
        editionRepository.findByIdForUpdate(editionId)
        return offerRepository.findByIdForUpdate(offerId)
    }

    /** A cancelled waiting booking lets go of its offer, so the places go to the next child. */
    private fun withdrawOffersOfCancelled(editionId: UUID) {
        offerRepository.findByWaitlistedEnrollmentEditionIdAndStatus(editionId, FeriasOfferStatus.OPEN)
            .filter { it.waitlistedEnrollment.status == FeriasDesportivasEnrollmentStatus.CANCELLED }
            .forEach {
                it.status = FeriasOfferStatus.WITHDRAWN
                offerRepository.saveAndFlush(it)
            }
    }

    /** A child whose last waiting days went: their sibling may lose the discount. */
    private fun leftTheEdition(waiting: FeriasDesportivasEnrollment): List<UUID> =
        if (waiting.status == FeriasDesportivasEnrollmentStatus.CANCELLED) {
            siblings.afterLeaving(waiting).map { it.id!! }
        } else {
            emptyList()
        }
}
