package pt.adcca.service.notifications

import java.time.Duration
import java.time.Instant
import org.springframework.stereotype.Service
import org.springframework.transaction.annotation.Transactional
import pt.adcca.controller.dto.AdminNotificationsResponse
import pt.adcca.controller.dto.CcExpiryNotification
import pt.adcca.controller.dto.NotificationSection
import pt.adcca.model.DuplicateMatchType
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

        return AdminNotificationsResponse(
            badgeCount = duplicates.size + ccNeedingAction + coachChildClaims.size,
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

    private companion object {
        /** The rest are reachable through the athletes list's CC filter. */
        const val MAX_CC_ITEMS = 10

        /** How long after a CC request the item stops counting in the badge. */
        val REQUEST_GRACE: Duration = Duration.ofDays(14)
    }
}
