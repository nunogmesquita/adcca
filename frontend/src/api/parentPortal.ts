import type { IdDocumentType } from "@/utils/idDocuments";
import type { GalleryAlbumDetail } from "./gallery";
import { API_BASE_URL, ApiError, networkFetch, throwIfNotOk } from "./http";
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
	photoUrl: string | null;
	birthDate: string;
	archived: boolean;
	activities: PortalActivityLabel[];
	renewable: boolean;
	/** MAIN: billed and enrols. CO: a co-guardian, who follows, edits and pays but buys nothing. */
	role?: PortalGuardianRole;
	/** The required declarations were never answered (the club enrolled the child): ask them. */
	consentsPending?: boolean;
}

export type PortalGuardianRole = "MAIN" | "CO";

export type PortalAlertKind = "CC_EXPIRING" | "CC_EXPIRED" | "EMD_MISSING" | "EMD_UNSIGNED";

export interface PortalAlert {
	kind: PortalAlertKind;
	athleteId: string;
	athleteName: string;
	date: string | null;
}

export interface PortalMe {
	id: string;
	/** Sent back with an edit, so a change the club made meanwhile is not overwritten. */
	version: number;
	name: string;
	email: string;
	phone: string | null;
	nif: string | null;
	cc: string | null;
	idDocumentType: IdDocumentType;
	ccValidity: string | null;
	relation: string;
	whatsAppConsent: boolean;
	archived: boolean;
	activeSeason: string | null;
	/** A request to change the sign-in email still waiting for the club. */
	pendingEmailChange: string | null;
	/** The guardian's own Cartão de Cidadão file, when the club has one. */
	ccDocument?: PortalOwnDocument | null;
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
	submissionId: string;
	hasOriginal: boolean;
	season: string;
	activity: string;
	status: string;
	monthlyFee: number;
	schedule: PortalScheduleSlot[];
	/** The activity trains in teams and the club has not chosen the child's yet. */
	teamPending?: boolean;
	location: string;
	startDate: string;
	cancelledAt: string | null;
	submittedAt: string | null;
}

export type EmdStatus = "TODO" | "UNSIGNED" | "DONE";

export interface PortalMeasurement {
	value: number;
	measuredOn: string;
}

export interface PortalAthlete {
	id: string;
	version: number;
	name: string;
	birthDate: string;
	photoUrl: string | null;
	gender: string;
	schoolYear: string | null;
	nif: string | null;
	cc: string | null;
	idDocumentType: IdDocumentType;
	ccValidity: string | null;
	address: string | null;
	zipCode: string | null;
	city: string | null;
	phone: string | null;
	archived: boolean;
	/** What the active enrollments cost a month, with discounts and any override. */
	monthlyTotal?: number | null;
	enrollments: PortalEnrollment[];
	teams: { name: string; activity: string; jerseyNumber: number | null }[];
	/** [applies] is false for a child in no sport that asks for the exam. */
	emd: { status: EmdStatus; applies: boolean };
	consents: {
		image: boolean;
		givenAt: string | null;
		/** The required declarations were never answered. */
		pending?: boolean;
	};
	measurements: { height: PortalMeasurement | null; weight: PortalMeasurement | null };
	documents: {
		id: string;
		docType: string;
		uploadedAt: string | null;
		/** A short-lived link to the file. */
		downloadUrl: string | null;
		fileName?: string | null;
		contentType?: string | null;
	}[];
	role?: PortalGuardianRole;
	/** For the main guardian: who else follows the child in the portal. */
	coGuardians?: string[];
	/** The child's brothers and sisters this guardian also follows. */
	siblings?: { id: string; name: string; photoUrl: string | null }[];
}

export type PortalAttendanceStatus = "PRESENT" | "LATE" | "EXCUSED" | "ABSENT" | "INJURED";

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
	/** A co-guardian's view: only their child's lines, no payment note or receipt. */
	sharedView?: boolean;
	/** In a shared view billing more than the lines shown, the whole amount the reference pays. */
	invoiceTotal?: number | null;
	/** The Férias edition a Férias invoice is for, shown in place of the month. */
	feriasEdition?: string | null;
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
	/** Opens our payment page, which then takes the place of both instruments. */
	paymentToken?: string | null;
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
	lines: {
		name: string;
		size: string | null;
		quantity: number;
		/** Handed over (a kit: all its articles). */
		delivered: boolean;
		deliveredOn: string | null;
	}[];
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
	/** Férias: UNBILLED, UNPAID, PARTIAL or PAID; null for Colónias. */
	paymentStatus?: string | null;
	amountDue?: number | null;
	refundPending?: number | null;
	/** Férias: the booked days, or the days waited for. */
	days?: string[];
	/** Férias: a place offered from the waiting list, to answer by [expiresAt]. */
	offer?: PortalFeriasOffer | null;
}

export interface PortalFeriasOffer {
	id: string;
	days: string[];
	expiresAt: string;
}

/** Accepts [acceptedDays] of a waiting-list offer; the other offered days leave the waiting list. */
export async function answerFeriasOffer(
	offerId: string,
	acceptedDays: string[],
): Promise<PortalCamp[]> {
	const response = await portalFetch(`/ferias-offers/${offerId}/answer`, {
		method: "POST",
		...json({ acceptedDays }),
	});
	return response.json();
}

export interface PortalCalendarEntry {
	type: string;
	title: string;
	startsAt: string;
	endsAt: string;
	location: string | null;
	athletes: { id: string; name: string; photoUrl: string | null }[];
	game: {
		opponent: string;
		homeAway: "HOME" | "AWAY";
		venue: string | null;
		/** The competition of an official game; left out of a friendly. */
		competition?: string | null;
		/** The federation page that publishes the competition's results. */
		resultsUrl?: string | null;
	} | null;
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
	const response = await networkFetch(`${API_BASE_URL}/api/v1/parent${path}`, {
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

/** True when the verified email has no family on file (it never enrolled anyone). */
export function isNotAParentError(error: unknown): boolean {
	return error instanceof ApiError && error.code === NOT_A_PARENT;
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

/** What the family can do about the holiday camps now. */
export interface PortalCampOptions {
	/** An open Férias Desportivas edition that one of the children is of age for. */
	feriasDesportivas: boolean;
	/** An open Colónias edition and a child in a school year it takes. */
	colonias: boolean;
	/** The family has booked a camp before. */
	hasBookings: boolean;
}

export const fetchPortalCampOptions = () => get<PortalCampOptions>("/camps/options");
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

/** The number of the last Novidades entry the parent read; 0 when they never read any. */
export const fetchPortalLastRead = async () =>
	(await get<{ lastEntry: number }>("/whats-new/read")).lastEntry;

export async function savePortalLastRead(lastEntry: number): Promise<void> {
	await portalFetch("/whats-new/read", { method: "PUT", body: JSON.stringify({ lastEntry }) });
}

// --- Edits (each save sends the version it loaded; a change the club made meanwhile answers 409) ---

export const PORTAL_STALE = "PORTAL_STALE";

export interface PortalParentUpdate {
	version: number;
	name: string;
	phone: string | null;
	nif: string | null;
	cc: string | null;
	idDocumentType: IdDocumentType;
	ccValidity: string | null;
	relation: string;
	whatsAppConsent: boolean;
}

export interface PortalAthleteUpdate {
	version: number;
	name: string;
	birthDate: string;
	gender: string;
	schoolYear: string | null;
	nif: string | null;
	cc: string | null;
	idDocumentType: IdDocumentType;
	ccValidity: string | null;
	address: string | null;
	zipCode: string | null;
	city: string | null;
	phone: string | null;
}

const json = (body: unknown): RequestInit => ({ body: JSON.stringify(body) });

export async function updatePortalMe(update: PortalParentUpdate): Promise<void> {
	await portalFetch("/me", { method: "PUT", ...json(update) });
}

export async function updatePortalAthlete(id: string, update: PortalAthleteUpdate): Promise<void> {
	await portalFetch(`/athletes/${id}`, { method: "PUT", ...json(update) });
}

export async function requestEmailChange(email: string, note: string): Promise<void> {
	await portalFetch("/me/email-change-request", { method: "POST", ...json({ email, note }) });
}

/** [cancel] and [data] answer pending declarations; both must be true. */
export async function updatePortalConsents(
	id: string,
	consents: { image?: boolean; cancel?: boolean; data?: boolean },
) {
	await portalFetch(`/athletes/${id}/consents`, { method: "PUT", ...json(consents) });
}

/** Where to put a new photo or Cartão de Cidadão of the child, before sending it to storage. */
export async function requestPortalUploadUrl(
	athleteId: string,
	file: { docType: string; fileName: string; contentType: string; fileSize: number },
): Promise<{ documentId: string; uploadUrl: string; expiresInSeconds: number }> {
	const response = await portalFetch(`/athletes/${athleteId}/documents/upload-url`, {
		method: "POST",
		...json(file),
	});
	return response.json();
}

/** Confirms a file sent to storage; a new card comes with its expiry date. */
export async function confirmPortalUpload(
	athleteId: string,
	documentId: string,
	ccValidity?: string,
): Promise<void> {
	await portalFetch(`/athletes/${athleteId}/documents/${documentId}/confirm`, {
		method: "POST",
		...json({ ccValidity: ccValidity ?? null }),
	});
}

/** A file of the guardian's own, as the portal lists it. */
export interface PortalOwnDocument {
	id: string;
	docType: string;
	uploadedAt: string | null;
	downloadUrl: string | null;
	fileName?: string | null;
	contentType?: string | null;
}

/** Where to put the guardian's own new Cartão de Cidadão. */
export async function requestPortalOwnCardUploadUrl(file: {
	fileName: string;
	contentType: string;
	fileSize: number;
}): Promise<{ documentId: string; uploadUrl: string; expiresInSeconds: number }> {
	const response = await portalFetch("/me/documents/upload-url", { method: "POST", ...json(file) });
	return response.json();
}

/** Confirms the guardian's new card with its expiry date. */
export async function confirmPortalOwnCard(documentId: string, ccValidity?: string): Promise<void> {
	await portalFetch(`/me/documents/${documentId}/confirm`, {
		method: "POST",
		...json({ ccValidity: ccValidity ?? null }),
	});
}

/** Takes away a photo or Cartão de Cidadão the parent handed in. */
export async function deletePortalDocument(athleteId: string, documentId: string): Promise<void> {
	await portalFetch(`/athletes/${athleteId}/documents/${documentId}`, { method: "DELETE" });
}

/** The frozen copy of what was sent with a submission. */
export interface PortalOriginal {
	takenAt?: string;
	season?: string;
	athlete?: Record<string, string | null>;
	parent?: Record<string, string | null>;
	activities?: {
		name: string;
		status: string;
		monthlyFee: string | null;
		enrollmentFee: string | null;
	}[];
	consents?: Record<string, boolean | string | null>;
	observations?: string | null;
}

/** A team the parent's child is on, as the portal's Galeria lists it. */
export interface PortalGalleryTeam {
	teamId: string;
	teamName: string;
	athleteNames: string[];
	albumCount: number;
	/** Albums added since the parent last opened this team's gallery. */
	newCount: number;
	previewUrls: string[];
}

export interface PortalGalleryAlbum {
	id: string;
	title: string;
	takenOn: string;
	photoCount: number;
	videoCount: number;
	coverUrl: string | null;
	unseen: boolean;
}

export interface PortalGalleryTeamAlbums {
	teamId: string;
	teamName: string;
	athleteNames: string[];
	albums: PortalGalleryAlbum[];
}

export const fetchPortalGallery = () => get<PortalGalleryTeam[]>("/gallery");
export const fetchPortalGalleryTeam = (teamId: string) =>
	get<PortalGalleryTeamAlbums>(`/gallery/teams/${teamId}`);
/** The parent has seen the team's albums: the "new" labels go from the next visit. */
export async function markPortalGallerySeen(teamId: string): Promise<void> {
	await portalFetch(`/gallery/teams/${teamId}/seen`, { method: "POST" });
}
export const fetchPortalGalleryAlbum = (teamId: string, albumId: string) =>
	get<GalleryAlbumDetail>(`/gallery/teams/${teamId}/albums/${albumId}`);
