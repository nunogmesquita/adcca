import type { PortalChildSummary, PortalMe } from "@/api/parentPortal";

/** Test data: a child in the club, with no activities and nothing to renew. */
export const portalChild = (over: Partial<PortalChildSummary> = {}): PortalChildSummary => ({
	id: "c1",
	name: "Inês Ferreira",
	photoUrl: null,
	birthDate: "2013-05-01",
	archived: false,
	activities: [],
	renewable: false,
	...over,
});

/** The signed-in guardian, with no children on the page and no document on file. */
export const portalMe = (over: Partial<PortalMe> = {}): PortalMe => ({
	id: "p",
	version: 3,
	name: "Ana Ferreira",
	email: "ana@exemplo.pt",
	phone: "913000111",
	nif: null,
	cc: null,
	idDocumentType: "CITIZEN_CARD",
	ccValidity: null,
	relation: "MAE",
	whatsAppConsent: true,
	archived: false,
	activeSeason: "2026/2027",
	pendingEmailChange: null,
	children: [],
	alerts: [],
	...over,
});
