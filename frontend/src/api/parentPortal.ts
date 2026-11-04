import { API_BASE_URL, ApiError, throwIfNotOk } from "./http";
import { getParentVerificationToken, setParentVerificationToken } from "./parentVerification";

/**
 * The parent portal API (/api/v1/parent). Every call sends the verification token the parent got
 * by typing the emailed code; with no token, or an expired one, it fails with
 * [PORTAL_SESSION_EXPIRED] so the portal sends the parent back to the code screen.
 */

export const PORTAL_SESSION_EXPIRED = "PORTAL_SESSION_EXPIRED";
export const NOT_A_PARENT = "NOT_A_PARENT";
const HEADER = "X-Parent-Verification";

export interface PortalActivityLabel {
	name: string;
	waitlisted: boolean;
}

export interface PortalChildSummary {
	id: string;
	name: string;
	birthDate: string;
	archived: boolean;
	activities: PortalActivityLabel[];
	renewable: boolean;
}

export type PortalAlertKind =
	| "CC_EXPIRING"
	| "CC_EXPIRED"
	| "EMD_EXPIRING"
	| "EMD_EXPIRED"
	| "EMD_MISSING";

export interface PortalAlert {
	kind: PortalAlertKind;
	athleteId: string;
	athleteName: string;
	date: string | null;
}

export interface PortalMe {
	id: string;
	name: string;
	email: string;
	phone: string | null;
	nif: string | null;
	cc: string | null;
	ccValidity: string | null;
	address: string | null;
	postalCode: string | null;
	city: string | null;
	relation: string;
	whatsAppConsent: boolean;
	archived: boolean;
	activeSeason: string | null;
	children: PortalChildSummary[];
	alerts: PortalAlert[];
}

export interface PortalScheduleSlot {
	weekday: string;
	startTime: string;
	endTime: string;
}

export interface PortalEnrollment {
	id: string;
	season: string;
	activity: string;
	status: string;
	monthlyFee: number;
	schedule: PortalScheduleSlot[];
	location: string;
	startDate: string;
	cancelledAt: string | null;
	submittedAt: string | null;
}

export type EmdStatus = "VALID" | "EXPIRING" | "EXPIRED" | "NOT_FIT" | "MISSING";

export interface PortalMeasurement {
	value: number;
	measuredOn: string;
}

export interface PortalAthlete {
	id: string;
	name: string;
	birthDate: string;
	gender: string;
	schoolYear: string | null;
	nif: string | null;
	cc: string | null;
	ccValidity: string | null;
	address: string | null;
	zipCode: string | null;
	city: string | null;
	phone: string | null;
	archived: boolean;
	enrollments: PortalEnrollment[];
	teams: { name: string; activity: string; jerseyNumber: number | null }[];
	emd: { status: EmdStatus; expiresOn: string | null };
	consents: {
		image: boolean;
		physical: boolean;
		physicalAt: string | null;
		givenAt: string | null;
	};
	measurements: { height: PortalMeasurement | null; weight: PortalMeasurement | null } | null;
	documents: { id: string; docType: string; uploadedAt: string | null }[];
}

export type PortalAttendanceStatus = "PRESENT" | "LATE" | "EXCUSED" | "ABSENT";

export interface PortalAttendanceMonth {
	month: string;
	present: number;
	late: number;
	excused: number;
	absent: number;
}

export interface PortalAttendance {
	months: PortalAttendanceMonth[];
	sessions: { date: string; team: string; status: PortalAttendanceStatus }[];
}

export interface PortalInvoiceSummary {
	id: string;
	referenceMonth: string;
	season: string;
	offCycle: boolean;
	netAmount: number;
	status: string;
	dueDate: string | null;
	paidAt: string | null;
	hasReceipt: boolean;
}

export interface PortalInvoiceDetail {
	summary: PortalInvoiceSummary;
	grossAmount: number;
	creditApplied: number;
	lineItems: { description: string; amount: number; type: string }[];
	multibanco: {
		entity: string | null;
		reference: string | null;
		amount: number;
		expiresAt: string | null;
	} | null;
	mbway: { payLinkUrl: string; expiresAt: string | null } | null;
	hasPaymentNote: boolean;
}

export interface PortalCredits {
	available: number;
	credits: { amount: number; remaining: number; reason: string; createdAt: string | null }[];
}

export interface PortalEquipmentOrder {
	id: string;
	athleteId: string | null;
	athleteName: string | null;
	createdAt: string | null;
	status: string;
	paymentStatus: string;
	lines: { name: string; size: string | null; quantity: number }[];
	total: number;
}

export interface PortalCamp {
	id: string;
	kind: "FERIAS_DESPORTIVAS" | "COLONIAS";
	edition: string;
	startDate: string;
	endDate: string;
	childName: string;
	athleteId: string | null;
	status: string;
	waitlisted: boolean;
	amount: number;
}

export interface PortalCalendarEntry {
	type: string;
	title: string;
	startsAt: string;
	endsAt: string;
	location: string | null;
	athletes: { id: string; name: string }[];
	game: { opponent: string; homeAway: "HOME" | "AWAY"; venue: string | null } | null;
}

export interface PortalCalendar {
	from: string;
	to: string;
	entries: PortalCalendarEntry[];
	blackouts: { name: string; startDate: string; endDate: string; activities: string[] }[];
}

export interface PortalSeasons {
	active: string | null;
	seasons: string[];
}

function token(): string {
	const stored = getParentVerificationToken();
	if (!stored) throw new ApiError("", 403, PORTAL_SESSION_EXPIRED);
	return stored;
}

async function portalFetch(path: string, init?: RequestInit): Promise<Response> {
	const response = await fetch(`${API_BASE_URL}/api/v1/parent${path}`, {
		...init,
		headers: {
			"Content-Type": "application/json",
			[HEADER]: token(),
			...(init?.headers as Record<string, string>),
		},
	});
	await throwIfNotOk(response);
	return response;
}

async function get<T>(path: string): Promise<T> {
	return (await portalFetch(path)).json() as Promise<T>;
}

/** True when [error] means the parent must type a new code. */
export function isPortalSessionError(error: unknown): boolean {
	return (
		error instanceof ApiError &&
		(error.code === PORTAL_SESSION_EXPIRED || error.code === NOT_A_PARENT)
	);
}

/** Swaps the token for a fresh one; rejects once the 12-hour session is over. */
export async function refreshPortalSession(): Promise<void> {
	const response = await portalFetch("/session/refresh", { method: "POST" });
	const { token: fresh, expiresInMinutes } = (await response.json()) as {
		token: string;
		expiresInMinutes: number;
	};
	setParentVerificationToken(fresh, expiresInMinutes);
}

export const fetchPortalMe = () => get<PortalMe>("/me");
export const fetchPortalAthlete = (id: string) => get<PortalAthlete>(`/athletes/${id}`);
export const fetchPortalAttendance = (id: string, season?: string) =>
	get<PortalAttendance>(
		`/athletes/${id}/attendance${season ? `?season=${encodeURIComponent(season)}` : ""}`,
	);
export const fetchPortalInvoices = (season?: string) =>
	get<PortalInvoiceSummary[]>(`/invoices${season ? `?season=${encodeURIComponent(season)}` : ""}`);
export const fetchPortalInvoice = (id: string) => get<PortalInvoiceDetail>(`/invoices/${id}`);
export const fetchPortalCredits = () => get<PortalCredits>("/credits");
export const fetchPortalEquipmentOrders = () => get<PortalEquipmentOrder[]>("/equipment-orders");
export const fetchPortalCamps = () => get<PortalCamp[]>("/camps");
export const fetchPortalSeasons = () => get<PortalSeasons>("/seasons");
export const fetchPortalCalendar = (from: string, to: string) =>
	get<PortalCalendar>(`/calendar?from=${from}&to=${to}`);

/** Downloads an invoice PDF (the token travels in a header, so a plain link cannot do it). */
export async function downloadPortalInvoicePdf(
	id: string,
	kind: "receipt" | "payment-note",
): Promise<void> {
	const response = await portalFetch(`/invoices/${id}/${kind}.pdf`, {
		headers: { Accept: "application/pdf" },
	});
	const blob = await response.blob();
	const disposition = response.headers.get("Content-Disposition") ?? "";
	const name = /filename="?([^";]+)"?/.exec(disposition)?.[1] ?? `${kind}.pdf`;
	const url = URL.createObjectURL(blob);
	const link = document.createElement("a");
	link.href = url;
	link.download = name;
	link.click();
	URL.revokeObjectURL(url);
}
