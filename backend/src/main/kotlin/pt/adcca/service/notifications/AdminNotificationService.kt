package pt.adcca.service.notifications

import pt.adcca.controller.dto.EmailChangeRequestNotification
import pt.adcca.controller.dto.ParentChangeNotification
import pt.adcca.model.ParentChangeKind
import pt.adcca.repository.ParentRepository
import pt.adcca.service.familychanges.EmailChangeService
import pt.adcca.service.familychanges.FamilyChangeLogService

import java.time.Duration
import java.time.Instant
import org.springframework.stereotype.Service
import org.springframework.transaction.annotation.Transactional
import pt.adcca.controller.dto.AdminNotificationsResponse
import pt.adcca.controller.dto.CancelledToSettleNotification
import pt.adcca.controller.dto.CcExpiryNotification
import pt.adcca.controller.dto.GuardianCcExpiryNotification
import pt.adcca.controller.dto.DiscountClaimNotification
import pt.adcca.controller.dto.CampRefundNotification
import pt.adcca.controller.dto.KitAbovePriceNotification
import pt.adcca.controller.dto.NotificationSection
import pt.adcca.controller.dto.ShopOrderNotification
import pt.adcca.controller.dto.ShopRefundNotification
import pt.adcca.controller.dto.TeamCcExpiryNotification
import pt.adcca.controller.dto.ParentArchivedNotification
import pt.adcca.controller.dto.ParentReactivatedNotification
import pt.adcca.controller.dto.UnplacedAthleteNotification
import pt.adcca.controller.dto.WaitlistNotification
import pt.adcca.model.AdminNotificationKind
import pt.adcca.model.ArchivedReason
import pt.adcca.model.DuplicateMatchType
import pt.adcca.model.EquipmentOrderStatus
import pt.adcca.model.ShopPaymentStatus
import pt.adcca.repository.AthleteRepository
import pt.adcca.repository.EnrollmentRepository
import pt.adcca.repository.EquipmentKitGroupRepository
import pt.adcca.repository.SeasonRepository
import pt.adcca.repository.ShopOrderRepository
import pt.adcca.service.AdminGamesService
import pt.adcca.service.CancelledEnrollmentSettlementService
import pt.adcca.service.ShopRefundService
import pt.adcca.service.cc.CcExpiry
import pt.adcca.service.cc.CcExpiryService
import pt.adcca.service.cc.GuardianCcExpiry
import pt.adcca.service.cc.TeamCcExpiry
import pt.adcca.service.discounts.DiscountClaimKind
import pt.adcca.service.discounts.DiscountClaimService
import pt.adcca.service.identity.DuplicateReviewService

/**
 * Builds the admin notification bell. Each section is computed live from its own source, so an
 * item disappears by itself once the underlying problem is fixed.
 */
@Service
class AdminNotificationService(
    private val duplicateReviewService: DuplicateReviewService,
    private val ccExpiryService: CcExpiryService,
    private val seasonRepository: SeasonRepository,
    private val enrollmentRepository: EnrollmentRepository,
    private val settlementService: CancelledEnrollmentSettlementService,
    private val athleteRepository: AthleteRepository,
    private val kitGroupRepository: EquipmentKitGroupRepository,
    private val familyChangeLog: FamilyChangeLogService,
    private val emailChangeService: EmailChangeService,
    private val parentRepository: ParentRepository,
    private val discountClaimService: DiscountClaimService,
    private val adminGamesService: AdminGamesService,
    private val feriasBillingService: pt.adcca.service.FeriasBillingService,
    private val feriasSiblingService: pt.adcca.service.FeriasSiblingService,
    private val campRefundService: pt.adcca.service.CampRefundService,
    private val coloniasBillingGaps: pt.adcca.service.ColoniasBillingGaps,
    private val shopOrders: ShopOrderRepository,
    private val shopRefunds: ShopRefundService,
    private val preferences: AdminNotificationPreferenceService,
) {

    /** The bell and the dashboard: every kind the admin keeps in the bell, the long lists capped. */
    @Transactional(readOnly = true)
    fun getNotifications(): AdminNotificationsResponse {
        val built = build(capped = true)
        val hidden = preferences.hiddenFromBell()
        return hidden.fold(built.response) { response, kind -> response.without(kind) }
            .copy(badgeCount = built.badge.filterKeys { it !in hidden }.values.sum())
    }

    /** Every item now pending of each of [kinds], uncapped, as the notification email lists them. */
    @Transactional(readOnly = true)
    fun pendingLines(kinds: Set<AdminNotificationKind>): Map<AdminNotificationKind, List<NotificationLine>> {
        if (kinds.isEmpty()) return emptyMap()
        val response = build(capped = false).response
        return kinds.associateWith { response.lines(it) }
    }

    private class Built(val response: AdminNotificationsResponse, val badge: Map<AdminNotificationKind, Int>)

    private fun <T> List<T>.cappedAt(max: Int, capped: Boolean) = if (capped) take(max) else this

    @Suppress("LongMethod")
    private fun build(capped: Boolean): Built {
        // Strong-ID matches first, then newest first (listPending's order) within each tier.
        val duplicates = duplicateReviewService.listPending()
            .sortedBy { if (it.matchType == DuplicateMatchType.CONFIDENT.name) 0 else 1 }

        val ccExpiry = ccExpiryService.findExpiring()
        // A CC the parent was asked for recently is waiting on them, not on the admin.
        val awaitingParent = Instant.now().minus(REQUEST_GRACE)
        val ccNeedingAction = ccExpiry.count { it.athlete.ccRenewalRequestedAt?.isAfter(awaitingParent) != true }

        val teamCcExpiry = ccExpiryService.findExpiringTeam()
        val guardianCcExpiry = ccExpiryService.findExpiringGuardians()

        val waitlist = waitlistItems()
        val cancelledToSettle = cancelledToSettleItems()
        val parentArchived = parentArchivedItems()
        val parentReactivated = parentRepository.findReactivatedSince(Instant.now().minus(PARENT_ARCHIVED_WINDOW))
            .map { ParentReactivatedNotification(it.id.toString(), it.name, it.reactivatedAt.toString()) }
        val kitsAbovePrice = kitsAbovePriceItems()
        val parentChanges = parentChangeItems()
        val emailChangeRequests = emailChangeRequestItems()
        val unplaced = unplacedItems()
        val siblingClaims = claimItems(DiscountClaimKind.SIBLING)
        val coachChildClaims = claimItems(DiscountClaimKind.COACH_CHILD)
        val educatorChildClaims = claimItems(DiscountClaimKind.EDUCATOR_CHILD)
        val gamesMissingResult = adminGamesService.missingResults()
        val feriasSiblingClaims = feriasSiblingService.pendingClaims().map {
            pt.adcca.controller.dto.FeriasSiblingClaimNotification(
                enrollmentId = it.id.toString(),
                childName = it.childName,
                parentName = it.parent.name,
                editionName = it.edition.name,
            )
        }
        val feriasEducatorClaims = feriasSiblingService.pendingEducatorClaims().map {
            pt.adcca.controller.dto.FeriasSiblingClaimNotification(
                enrollmentId = it.id.toString(),
                childName = it.childName,
                parentName = it.parent.name,
                editionName = it.edition.name,
            )
        }
        val campBillingGaps = feriasBillingService.gaps().map { gap ->
            pt.adcca.controller.dto.CampBillingGapNotification(
                kind = "FERIAS",
                enrollmentId = gap.booking.id.toString(),
                childName = gap.booking.childName,
                parentName = gap.booking.parent.name,
                editionName = gap.booking.edition.name,
                amount = gap.toSettle,
            )
        } + coloniasBillingGaps.gaps().map { place ->
            pt.adcca.controller.dto.CampBillingGapNotification(
                kind = "COLONIAS",
                enrollmentId = place.id.toString(),
                childName = place.childName,
                parentName = place.parent.name,
                editionName = place.edition.name,
                amount = place.amount,
            )
        }
        val campRefunds = campRefundService.pending().map {
            CampRefundNotification(
                refundId = it.refund.id.toString(),
                kind = it.kind.name,
                enrollmentId = it.enrollmentId.toString(),
                childName = it.childName,
                editionName = it.editionName,
                amount = it.refund.amount,
            )
        }
        val shopOrderItems = shopOrderItems()
        val shopRefundItems = shopRefundItems()

        val badge = mapOf(
            AdminNotificationKind.DUPLICATES to duplicates.size,
            AdminNotificationKind.CC_EXPIRY to ccNeedingAction,
            AdminNotificationKind.TEAM_CC_EXPIRY to teamCcExpiry.size,
            AdminNotificationKind.GUARDIAN_CC_EXPIRY to guardianCcExpiry.size,
            AdminNotificationKind.WAITLIST to waitlist.size,
            AdminNotificationKind.CANCELLED_TO_SETTLE to cancelledToSettle.size,
            AdminNotificationKind.KITS_ABOVE_PRICE to kitsAbovePrice.size,
            AdminNotificationKind.PARENT_CHANGES to parentChanges.size,
            AdminNotificationKind.EMAIL_CHANGE_REQUESTS to emailChangeRequests.size,
            AdminNotificationKind.SIBLING_CLAIMS to siblingClaims.size,
            AdminNotificationKind.COACH_CHILD_CLAIMS to coachChildClaims.size,
            AdminNotificationKind.EDUCATOR_CHILD_CLAIMS to educatorChildClaims.size,
            AdminNotificationKind.GAMES_MISSING_RESULT to gamesMissingResult.size,
            AdminNotificationKind.CAMP_REFUNDS to campRefunds.size,
            AdminNotificationKind.FERIAS_SIBLING_CLAIMS to feriasSiblingClaims.size,
            AdminNotificationKind.FERIAS_EDUCATOR_CLAIMS to feriasEducatorClaims.size,
            AdminNotificationKind.CAMP_BILLING_GAPS to campBillingGaps.size,
            AdminNotificationKind.SHOP_ORDERS to shopOrderItems.size,
            AdminNotificationKind.SHOP_REFUNDS to shopRefundItems.size,
        )

        val response = AdminNotificationsResponse(
            badgeCount = badge.values.sum(),
            shopOrders = NotificationSection(shopOrderItems.size, shopOrderItems.cappedAt(MAX_SHOP_ORDERS, capped)),
            shopRefunds = NotificationSection(shopRefundItems.size, shopRefundItems),
            campBillingGaps = NotificationSection(campBillingGaps.size, campBillingGaps),
            feriasEducatorClaims = NotificationSection(feriasEducatorClaims.size, feriasEducatorClaims),
            campRefunds = NotificationSection(campRefunds.size, campRefunds),
            feriasSiblingClaims = NotificationSection(feriasSiblingClaims.size, feriasSiblingClaims),
            siblingClaims = NotificationSection(siblingClaims.size, siblingClaims),
            coachChildClaims = NotificationSection(coachChildClaims.size, coachChildClaims),
            educatorChildClaims = NotificationSection(educatorChildClaims.size, educatorChildClaims),
            gamesMissingResult = NotificationSection(
                gamesMissingResult.size,
                gamesMissingResult.cappedAt(MAX_MISSING, capped),
            ),
            cancelledToSettle = NotificationSection(cancelledToSettle.size, cancelledToSettle),
            parentArchived = NotificationSection(parentArchived.size, parentArchived),
            parentReactivated = NotificationSection(parentReactivated.size, parentReactivated),
            kitsAbovePrice = NotificationSection(kitsAbovePrice.size, kitsAbovePrice),
            unplaced = NotificationSection(unplaced.size, unplaced.cappedAt(MAX_UNPLACED_ITEMS, capped)),
            parentChanges = NotificationSection(parentChanges.size, parentChanges.cappedAt(MAX_PARENT_CHANGES, capped)),
            emailChangeRequests = NotificationSection(emailChangeRequests.size, emailChangeRequests),
            waitlist = NotificationSection(
                total = waitlist.size,
                items = waitlist.cappedAt(MAX_WAITLIST_ITEMS, capped),
            ),
            duplicates = NotificationSection(total = duplicates.size, items = duplicates),
            teamCcExpiry = teamCcSection(teamCcExpiry),
            guardianCcExpiry = guardianCcSection(guardianCcExpiry),
            ccExpiry = athleteCcSection(ccExpiry, capped),
        )
        return Built(response, badge)
    }

    /** Loja orders paid and still Registada, the one waiting longest first. */
    private fun shopOrderItems(): List<ShopOrderNotification> = shopOrders
        .findByPaymentStatusAndStatusOrderByPaidAtAsc(ShopPaymentStatus.PAID, EquipmentOrderStatus.PENDING)
        .map { ShopOrderNotification(it.id.toString(), it.orderNumber, it.buyerName, it.totalAmount) }

    private fun shopRefundItems(): List<ShopRefundNotification> = shopRefunds.pending().map {
        ShopRefundNotification(
            refundId = it.id.toString(),
            orderId = it.order.id.toString(),
            orderNumber = it.order.orderNumber,
            buyerName = it.order.buyerName,
            amount = it.amount,
        )
    }

    private fun teamCcSection(expiring: List<TeamCcExpiry>) = NotificationSection(
        total = expiring.size,
        items = expiring.map {
            TeamCcExpiryNotification(
                coachId = it.coach.id.toString(),
                coachName = it.coach.name,
                kind = it.coach.kind.name,
                ccValidity = it.coach.ccValidity.toString(),
                status = it.status.name,
            )
        },
    )

    private fun guardianCcSection(expiring: List<GuardianCcExpiry>) = NotificationSection(
        total = expiring.size,
        items = expiring.map {
            GuardianCcExpiryNotification(
                parentId = it.parent.id.toString(),
                parentName = it.parent.name,
                ccValidity = it.parent.ccValidity.toString(),
                status = it.status.name,
                idDocumentType = it.parent.idDocumentType,
            )
        },
    )

    private fun athleteCcSection(expiring: List<CcExpiry>, capped: Boolean) = NotificationSection(
        total = expiring.size,
        items = expiring.cappedAt(MAX_CC_ITEMS, capped).map {
            CcExpiryNotification(
                athleteId = it.athlete.id.toString(),
                athleteName = it.athlete.name,
                ccValidity = it.athlete.ccValidity.toString(),
                status = it.status.name,
                idDocumentType = it.athlete.idDocumentType,
                renewalRequestedAt = it.athlete.ccRenewalRequestedAt?.toString(),
            )
        },
    )

    private fun claimItems(kind: DiscountClaimKind): List<DiscountClaimNotification> =
        discountClaimService.pending(kind).map {
            DiscountClaimNotification(
                athleteId = it.id.toString(),
                athleteName = it.name,
                athleteGender = it.gender,
                parentId = it.parent.id.toString(),
                parentName = it.parent.name,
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

    /** Athletes of the active season whose activity has teams, none of them theirs yet. */
    private fun unplacedItems(): List<UnplacedAthleteNotification> {
        val season = seasonRepository.findByIsActiveTrue().orElse(null) ?: return emptyList()
        return enrollmentRepository.findUnplacedBySeason(season.name).map { enrollment ->
            UnplacedAthleteNotification(
                enrollmentId = enrollment.id.toString(),
                athleteId = enrollment.athlete.id.toString(),
                athleteName = enrollment.athlete.name,
                sport = enrollment.activity.sport,
                level = enrollment.activity.level,
            )
        }
    }

    /** Enrollments cancelled this season whose issued invoices nobody has settled yet. */
    private fun cancelledToSettleItems(): List<CancelledToSettleNotification> {
        val season = seasonRepository.findByIsActiveTrue().orElse(null) ?: return emptyList()
        return settlementService.awaitingSettlement(season.name).map { enrollment ->
            CancelledToSettleNotification(
                enrollmentId = enrollment.id.toString(),
                athleteId = enrollment.athlete.id.toString(),
                athleteName = enrollment.athlete.name,
                activity = "${enrollment.activity.sport} - ${enrollment.activity.level}",
                cancelledAt = enrollment.cancelledAt.toString(),
                invoiceCount = settlementService.invoicesToSettle(enrollment).size,
            )
        }
    }

    /** Athletes a parent archived by removing their last activity, for a couple of weeks. */
    private fun parentArchivedItems(): List<ParentArchivedNotification> =
        athleteRepository.findArchivedForReasonSince(
            ArchivedReason.PARENT_REMOVED_ACTIVITIES,
            Instant.now().minus(PARENT_ARCHIVED_WINDOW),
        ).map { ParentArchivedNotification(it.id.toString(), it.name, it.deletedAt.toString()) }

    /** What parents changed in the portal that no admin has marked seen yet. */
    private fun parentChangeItems(): List<ParentChangeNotification> {
        val entries = familyChangeLog.unseen()
        val parents = parentRepository.findAllById(entries.map { it.parentId }.toSet()).associateBy { it.id }
        val athletes = athleteRepository.findAllById(entries.mapNotNull { it.athleteId }.toSet()).associateBy { it.id }
        return entries.filter { it.kind != ParentChangeKind.EMAIL_CHANGE_REQUEST }.map { entry ->
            ParentChangeNotification(
                id = entry.id.toString(),
                parentId = entry.parentId.toString(),
                parentName = parents[entry.parentId]?.name.orEmpty(),
                athleteId = entry.athleteId?.toString(),
                athleteName = entry.athleteId?.let { athletes[it]?.name },
                kind = entry.kind.name,
                fields = entry.changes.map { it.field },
                outOfAgeGroup = entry.outOfAgeGroup,
                createdAt = entry.createdAt?.toString(),
            )
        }
    }

    private fun emailChangeRequestItems(): List<EmailChangeRequestNotification> {
        val requests = emailChangeService.allPending()
        val parents = parentRepository.findAllById(requests.map { it.parentId }.toSet()).associateBy { it.id }
        return requests.map { request ->
            val parent = parents[request.parentId]
            EmailChangeRequestNotification(
                id = request.id.toString(),
                parentId = request.parentId.toString(),
                parentName = parent?.name.orEmpty(),
                currentEmail = parent?.email.orEmpty(),
                requestedEmail = request.requestedEmail.orEmpty(),
                note = request.note,
                createdAt = request.createdAt?.toString(),
            )
        }
    }

    /** Kits priced above the sum of their active items: buying the kit would cost more. */
    private fun kitsAbovePriceItems(): List<KitAbovePriceNotification> =
        kitGroupRepository.findAllWithItems().mapNotNull { kit ->
            val total = kit.activeItemsTotal()
            val above = kit.items.any { it.active } && kit.price > total
            if (above) {
                KitAbovePriceNotification(kit.name, kit.price, total)
            } else {
                null
            }
        }

    private companion object {
        val PARENT_ARCHIVED_WINDOW: Duration = Duration.ofDays(14)

        const val MAX_WAITLIST_ITEMS = 10

        const val MAX_UNPLACED_ITEMS = 20

        const val MAX_PARENT_CHANGES = 20

        const val MAX_MISSING = 20

        const val MAX_SHOP_ORDERS = 20

        /** The rest are reachable through the athletes list's CC filter. */
        const val MAX_CC_ITEMS = 10

        /** How long after a CC request the item stops counting in the badge. */
        val REQUEST_GRACE: Duration = Duration.ofDays(14)
    }
}
