package pt.adcca.service.notifications

import java.time.Duration
import java.time.Instant
import org.springframework.stereotype.Service
import org.springframework.transaction.annotation.Transactional
import pt.adcca.controller.dto.AdminNotificationsResponse
import pt.adcca.controller.dto.CcExpiryNotification
import pt.adcca.controller.dto.NotificationSection
import pt.adcca.controller.dto.WaitlistNotification
import pt.adcca.model.DuplicateMatchType
import pt.adcca.repository.EnrollmentRepository
import pt.adcca.repository.SeasonRepository
import pt.adcca.service.CoachChildClaimService
import pt.adcca.service.cc.CcExpiryService
import pt.adcca.service.identity.DuplicateReviewService

/**
 * Builds the admin notification bell. Each section is computed live from its own source, so an
 * item disappears by itself once the underlying problem is fixed.
 */
@Service
class AdminNotificationService(
    private val duplicateReviewService: DuplicateReviewService,
    private val ccExpiryService: CcExpiryService,
    private val coachChildClaimService: CoachChildClaimService,
    private val seasonRepository: SeasonRepository,
    private val enrollmentRepository: EnrollmentRepository,
) {

    @Transactional(readOnly = true)
    fun getNotifications(): AdminNotificationsResponse {
        // Strong-ID matches first, then newest first (listPending's order) within each tier.
        val duplicates = duplicateReviewService.listPending()
            .sortedBy { if (it.matchType == DuplicateMatchType.CONFIDENT.name) 0 else 1 }

        val coachChildClaims = coachChildClaimService.listPending()

        val ccExpiry = ccExpiryService.findExpiring()
        // A CC the parent was asked for recently is waiting on them, not on the admin.
        val awaitingParent = Instant.now().minus(REQUEST_GRACE)
        val ccNeedingAction = ccExpiry.count { it.athlete.ccRenewalRequestedAt?.isAfter(awaitingParent) != true }

        val waitlist = waitlistItems()

        return AdminNotificationsResponse(
            badgeCount = duplicates.size + ccNeedingAction + coachChildClaims.size + waitlist.size,
            waitlist = NotificationSection(total = waitlist.size, items = waitlist.take(MAX_WAITLIST_ITEMS)),
            duplicates = NotificationSection(total = duplicates.size, items = duplicates),
            coachChildClaims = NotificationSection(total = coachChildClaims.size, items = coachChildClaims),
            ccExpiry = NotificationSection(
                total = ccExpiry.size,
                items = ccExpiry.take(MAX_CC_ITEMS).map {
                    CcExpiryNotification(
                        athleteId = it.athlete.id.toString(),
                        athleteName = it.athlete.name,
                        ccValidity = it.athlete.ccValidity.toString(),
                        status = it.status.name,
                        renewalRequestedAt = it.athlete.ccRenewalRequestedAt?.toString(),
                    )
                },
            ),
        )
    }

    /** Everyone waiting in the active season, with their place in their activity's queue. */
    private fun waitlistItems(): List<WaitlistNotification> {
        val season = seasonRepository.findByIsActiveTrue().orElse(null) ?: return emptyList()
        val queued = enrollmentRepository.findWaitlistedBySeason(season.name)
        val places = mutableMapOf<java.util.UUID, Int>()
        return queued.map { enrollment ->
            val position = places.merge(enrollment.activity.id!!, 1, Int::plus)!!
            WaitlistNotification(
                enrollmentId = enrollment.id.toString(),
                athleteId = enrollment.athlete.id.toString(),
                athleteName = enrollment.athlete.name,
                activity = "${enrollment.activity.sport} - ${enrollment.activity.level}",
                position = position,
            )
        }
    }

    private companion object {
        const val MAX_WAITLIST_ITEMS = 10

        /** The rest are reachable through the athletes list's CC filter. */
        const val MAX_CC_ITEMS = 10

        /** How long after a CC request the item stops counting in the badge. */
        val REQUEST_GRACE: Duration = Duration.ofDays(14)
    }
}
