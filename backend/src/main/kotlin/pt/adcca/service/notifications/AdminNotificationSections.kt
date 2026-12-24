package pt.adcca.service.notifications

import java.time.LocalDate
import java.time.format.DateTimeFormatter
import pt.adcca.controller.dto.AdminNotificationsResponse
import pt.adcca.controller.dto.NotificationSection
import pt.adcca.model.AdminNotificationKind
import pt.adcca.model.AdminNotificationKind.CAMP_BILLING_GAPS
import pt.adcca.model.AdminNotificationKind.CAMP_REFUNDS
import pt.adcca.model.AdminNotificationKind.CANCELLED_TO_SETTLE
import pt.adcca.model.AdminNotificationKind.CC_EXPIRY
import pt.adcca.model.AdminNotificationKind.COACH_CHILD_CLAIMS
import pt.adcca.model.AdminNotificationKind.DUPLICATES
import pt.adcca.model.AdminNotificationKind.EDUCATOR_CHILD_CLAIMS
import pt.adcca.model.AdminNotificationKind.EMAIL_CHANGE_REQUESTS
import pt.adcca.model.AdminNotificationKind.FERIAS_EDUCATOR_CLAIMS
import pt.adcca.model.AdminNotificationKind.FERIAS_SIBLING_CLAIMS
import pt.adcca.model.AdminNotificationKind.GAMES_MISSING_RESULT
import pt.adcca.model.AdminNotificationKind.GUARDIAN_CC_EXPIRY
import pt.adcca.model.AdminNotificationKind.KITS_ABOVE_PRICE
import pt.adcca.model.AdminNotificationKind.PARENT_ARCHIVED
import pt.adcca.model.AdminNotificationKind.PARENT_CHANGES
import pt.adcca.model.AdminNotificationKind.PARENT_REACTIVATED
import pt.adcca.model.AdminNotificationKind.SHOP_ORDERS
import pt.adcca.model.AdminNotificationKind.SHOP_REFUNDS
import pt.adcca.model.AdminNotificationKind.SIBLING_CLAIMS
import pt.adcca.model.AdminNotificationKind.TEAM_CC_EXPIRY
import pt.adcca.model.AdminNotificationKind.UNPLACED
import pt.adcca.model.AdminNotificationKind.WAITLIST

private fun <T> empty() = NotificationSection<T>(0, emptyList())
private const val ISO_DATE_LENGTH = 10
private val DATE: DateTimeFormatter = DateTimeFormatter.ofPattern("dd/MM/yyyy")

private fun date(iso: String): String =
    runCatching {
        LocalDate.parse(iso.take(ISO_DATE_LENGTH)).format(DATE)
    }.getOrDefault(iso)

private fun ccLine(status: String, validity: String) =
    if (status == "EXPIRED") "CC expirado a ${date(validity)}" else "CC expira a ${date(validity)}"

/** The response with [kind]'s section emptied: the admin keeps it out of the bell. */
@Suppress("CyclomaticComplexMethod")
fun AdminNotificationsResponse.without(kind: AdminNotificationKind): AdminNotificationsResponse = when (kind) {
    DUPLICATES -> copy(duplicates = empty())
    CC_EXPIRY -> copy(ccExpiry = empty())
    TEAM_CC_EXPIRY -> copy(teamCcExpiry = empty())
    GUARDIAN_CC_EXPIRY -> copy(guardianCcExpiry = empty())
    WAITLIST -> copy(waitlist = empty())
    CANCELLED_TO_SETTLE -> copy(cancelledToSettle = empty())
    PARENT_ARCHIVED -> copy(parentArchived = empty())
    PARENT_REACTIVATED -> copy(parentReactivated = empty())
    KITS_ABOVE_PRICE -> copy(kitsAbovePrice = empty())
    UNPLACED -> copy(unplaced = empty())
    PARENT_CHANGES -> copy(parentChanges = empty())
    EMAIL_CHANGE_REQUESTS -> copy(emailChangeRequests = empty())
    SIBLING_CLAIMS -> copy(siblingClaims = empty())
    COACH_CHILD_CLAIMS -> copy(coachChildClaims = empty())
    EDUCATOR_CHILD_CLAIMS -> copy(educatorChildClaims = empty())
    GAMES_MISSING_RESULT -> copy(gamesMissingResult = empty())
    CAMP_BILLING_GAPS -> copy(campBillingGaps = empty())
    CAMP_REFUNDS -> copy(campRefunds = empty())
    FERIAS_SIBLING_CLAIMS -> copy(feriasSiblingClaims = empty())
    FERIAS_EDUCATOR_CLAIMS -> copy(feriasEducatorClaims = empty())
    SHOP_ORDERS -> copy(shopOrders = empty())
    SHOP_REFUNDS -> copy(shopRefunds = empty())
}

/** [kind]'s items as the notification email lists them, each with the admin page that settles it. */
@Suppress("CyclomaticComplexMethod", "LongMethod")
fun AdminNotificationsResponse.lines(kind: AdminNotificationKind): List<NotificationLine> = when (kind) {
    DUPLICATES -> duplicates.items.map {
        NotificationLine(
            it.id,
            "${it.newAthleteName} e ${it.matchedAthleteName} podem ser a mesma pessoa",
            "/admin/atletas/${it.newAthleteId}",
        )
    }
    CC_EXPIRY -> ccExpiry.items.map {
        NotificationLine(
            it.athleteId,
            "${it.athleteName}: ${ccLine(it.status, it.ccValidity)}",
            "/admin/atletas/${it.athleteId}",
        )
    }
    TEAM_CC_EXPIRY -> teamCcExpiry.items.map {
        NotificationLine(
            it.coachId,
            "${it.coachName}: ${ccLine(it.status, it.ccValidity)}",
            "/admin/equipa-tecnica/${it.coachId}",
        )
    }
    GUARDIAN_CC_EXPIRY -> guardianCcExpiry.items.map {
        NotificationLine(
            it.parentId,
            "${it.parentName}: ${ccLine(it.status, it.ccValidity)}",
            "/admin/encarregados-educacao/${it.parentId}",
        )
    }
    WAITLIST -> waitlist.items.map {
        NotificationLine(
            it.enrollmentId,
            "${it.athleteName}: ${it.activity}, n.º ${it.position} da lista",
            "/admin/atletas/${it.athleteId}",
        )
    }
    CANCELLED_TO_SETTLE -> cancelledToSettle.items.map {
        NotificationLine(
            it.enrollmentId,
            "${it.athleteName}: ${it.activity}, cancelada a ${date(it.cancelledAt)}",
            "/admin/atletas/${it.athleteId}",
        )
    }
    PARENT_ARCHIVED -> parentArchived.items.map {
        NotificationLine(it.athleteId, "${it.athleteName}, a ${date(it.archivedAt)}", "/admin/atletas/${it.athleteId}")
    }
    PARENT_REACTIVATED -> parentReactivated.items.map {
        NotificationLine(
            it.parentId,
            "${it.parentName}, a ${date(it.reactivatedAt)}",
            "/admin/encarregados-educacao/${it.parentId}",
        )
    }
    KITS_ABOVE_PRICE -> kitsAbovePrice.items.map {
        NotificationLine(
            it.name,
            "${it.name}: ${it.price.toPlainString()} € e as peças somam ${it.itemsTotal.toPlainString()} €",
            "/admin/equipamentos",
        )
    }
    UNPLACED -> unplaced.items.map {
        NotificationLine(
            it.enrollmentId,
            "${it.athleteName}: ${it.sport} - ${it.level}",
            "/admin/atletas/${it.athleteId}",
        )
    }
    PARENT_CHANGES -> parentChanges.items.map {
        NotificationLine(
            it.id,
            listOfNotNull(it.parentName, it.athleteName).joinToString(", ") + " alterou dados no portal",
            "/admin/encarregados-educacao/${it.parentId}",
        )
    }
    EMAIL_CHANGE_REQUESTS -> emailChangeRequests.items.map {
        NotificationLine(
            it.id,
            "${it.parentName} pede para mudar o email para ${it.requestedEmail}",
            "/admin/encarregados-educacao/${it.parentId}",
        )
    }
    SIBLING_CLAIMS -> siblingClaims.items.map { claimLine(it) }
    COACH_CHILD_CLAIMS -> coachChildClaims.items.map { claimLine(it) }
    EDUCATOR_CHILD_CLAIMS -> educatorChildClaims.items.map { claimLine(it) }
    GAMES_MISSING_RESULT -> gamesMissingResult.items.map {
        NotificationLine(
            it.eventId,
            "${it.sport}, ${it.teamName} contra ${it.opponent}, a ${date(it.startsAt)}",
            "/admin/jogos?vista=epoca&team=${it.teamId}",
        )
    }
    CAMP_BILLING_GAPS -> campBillingGaps.items.map {
        NotificationLine(
            "${it.kind}:${it.enrollmentId}",
            "${it.childName}, ${it.editionName}: faturar ${it.amount.toPlainString()} €",
            campPath(it.kind, it.enrollmentId),
        )
    }
    CAMP_REFUNDS -> campRefunds.items.map {
        NotificationLine(
            it.refundId,
            "${it.childName}, ${it.editionName}: devolver ${it.amount.toPlainString()} €",
            campPath(it.kind, it.enrollmentId),
        )
    }
    FERIAS_SIBLING_CLAIMS -> feriasSiblingClaims.items.map {
        NotificationLine(
            it.enrollmentId,
            "${it.childName}, ${it.editionName} (EE ${it.parentName})",
            "/admin/ferias-desportivas/${it.enrollmentId}",
        )
    }
    FERIAS_EDUCATOR_CLAIMS -> feriasEducatorClaims.items.map {
        NotificationLine(
            it.enrollmentId,
            "${it.childName}, ${it.editionName} (EE ${it.parentName})",
            "/admin/ferias-desportivas/${it.enrollmentId}",
        )
    }
    SHOP_ORDERS -> shopOrders.items.map {
        NotificationLine(
            it.orderId,
            listOfNotNull(it.orderNumber, it.buyerName).joinToString(", ") + ": ${it.amount.toPlainString()} €",
            shopOrderPath(it.orderId),
        )
    }
    SHOP_REFUNDS -> shopRefunds.items.map {
        NotificationLine(
            it.refundId,
            listOfNotNull(it.orderNumber, it.buyerName).joinToString(", ") +
                ": devolver ${it.amount.toPlainString()} €",
            shopOrderPath(it.orderId),
        )
    }
}

private fun claimLine(claim: pt.adcca.controller.dto.DiscountClaimNotification) =
    NotificationLine(
        claim.athleteId,
        "${claim.athleteName} (EE ${claim.parentName})",
        "/admin/atletas/${claim.athleteId}",
    )

private fun shopOrderPath(orderId: String) = "/admin/equipamentos/loja/$orderId"

private fun campPath(kind: String, enrollmentId: String) =
    if (kind == "COLONIAS") "/admin/colonias/$enrollmentId" else "/admin/ferias-desportivas/$enrollmentId"
