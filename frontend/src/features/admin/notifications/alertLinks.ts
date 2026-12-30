import type { AlertItems, AlertKind } from "@/api/adminNotifications";
import { campEnrollmentPath } from "@/api/campRefunds";
import { kitLabel } from "@/utils/kitLabel";
import type { ResolvableKind } from "./ResolvableItems";

/** The alerts seen to on a page; the others are settled from their row (ResolvableItems). */
export type LinkedKind = Exclude<AlertKind, ResolvableKind>;

/** Who or what an alert is about, and the page to see to it on. */
export interface AlertLink {
	id: string;
	name: string;
	to: string;
}

const athlete = (item: { athleteId: string; athleteName: string }): AlertLink => ({
	id: item.athleteId,
	name: item.athleteName,
	to: `/admin/atletas/${item.athleteId}`,
});

const guardian = (item: { parentId: string; parentName: string }): AlertLink => ({
	id: item.parentId,
	name: item.parentName,
	to: `/admin/encarregados-educacao/${item.parentId}`,
});

const feriasPlace = (item: { enrollmentId: string; childName: string }): AlertLink => ({
	id: item.enrollmentId,
	name: item.childName,
	to: campEnrollmentPath("FERIAS", item.enrollmentId),
});

const shopOrder = (item: AlertItems["shopOrders"]): AlertLink => ({
	id: item.orderId,
	name: item.buyerName ? `${item.orderNumber}, ${item.buyerName}` : item.orderNumber,
	to: `/admin/equipamentos/loja/${item.orderId}`,
});

/** Where each alert leads, the same from the bell and from the dashboard. */
export const ALERT_LINKS: { [K in LinkedKind]: (item: AlertItems[K]) => AlertLink } = {
	ccExpiry: athlete,
	guardianCcExpiry: guardian,
	teamCcExpiry: (item) => ({
		id: item.coachId,
		name: item.coachName,
		to: `/admin/equipa-tecnica/${item.coachId}`,
	}),
	waitlist: (item) => ({ ...athlete(item), id: item.enrollmentId }),
	unplaced: (item) => ({
		id: item.enrollmentId,
		name: item.athleteName,
		to: `/admin/equipas?${new URLSearchParams({ modalidade: item.sport, escalao: item.level })}`,
	}),
	gamesMissingResult: (item) => ({
		id: item.eventId,
		name: `${item.sport}, ${item.teamName}`,
		to: `/admin/jogos?vista=epoca&team=${item.teamId}`,
	}),
	kitsAbovePrice: (item) => ({
		id: item.name,
		name: kitLabel(item.name),
		to: "/admin/equipamentos?config=kits",
	}),
	feriasSiblingClaims: feriasPlace,
	feriasEducatorClaims: feriasPlace,
	campBillingGaps: (item) => ({
		...feriasPlace(item),
		to: campEnrollmentPath(item.kind, item.enrollmentId),
	}),
	campRefunds: (item) => ({
		id: item.refundId,
		name: item.childName,
		to: campEnrollmentPath(item.kind, item.enrollmentId),
	}),
	shopOrders: shopOrder,
	shopRefunds: (item) => ({ ...shopOrder(item), id: item.refundId }),
	parentArchived: athlete,
	parentReactivated: guardian,
};
