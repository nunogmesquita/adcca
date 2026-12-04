import type { InvoiceAdjustment, InvoiceToSettle } from "./adminNotifications";
import { authFetch } from "./authFetch";
import { API_BASE_URL } from "./http";
import type { CreateParentRequest } from "./parents";

const BASE = `${API_BASE_URL}/api/v1/admin/athletes`;

export type ArchivedReason = "ADMIN_ARCHIVED" | "PARENT_REMOVED_ACTIVITIES" | "NO_LIVE_ENROLLMENTS";

/** A live enrollment the archive cancels, with the issued invoices to decide on. */
export interface ArchivedEnrollmentPreview {
	enrollmentId: string;
	label: string;
	status: string;
	invoices: InvoiceToSettle[];
}

export interface AthleteArchivePreview {
	athleteName: string;
	enrollments: ArchivedEnrollmentPreview[];
	/** Camp enrollments and equipment orders still in progress: listed, not cancelled. */
	pendingPurchases: string[];
	/** True when this is the parent's last active athlete. */
	parentArchived: boolean;
}

export interface EnrollmentInvoiceAdjustments {
	enrollmentId: string;
	adjustments: InvoiceAdjustment[];
}

export type AthleteEventType =
	| "ARCHIVED"
	| "RESTORED"
	| "PARENT_CHANGED"
	| "ANONYMIZED"
	| "HARD_DELETED";

export interface AthleteEvent {
	type: AthleteEventType;
	reason: ArchivedReason | null;
	/** "admin:<email>", "parent:<email>" or "system". */
	actor: string;
	details: Record<string, string | null> | null;
	createdAt: string;
}

/** An active athlete with nothing live in the active season (did not renew). */
export interface InactiveAthlete {
	id: string;
	name: string;
	gender: string;
	parentName: string;
	lastSeason: string | null;
}

export async function fetchArchivePreview(athleteId: string): Promise<AthleteArchivePreview> {
	const response = await authFetch(`${BASE}/${athleteId}/archive-preview`);
	return response.json();
}

/** What leaving [season] cancels: that season's live enrollments; the athlete is not archived. */
export async function fetchSeasonCancelPreview(
	athleteId: string,
	season: string,
): Promise<AthleteArchivePreview> {
	const response = await authFetch(
		`${BASE}/${athleteId}/season-cancel-preview?${new URLSearchParams({ season })}`,
	);
	return response.json();
}

/** Cancels the athlete's live enrollments in [season] with the given decisions; no archive. */
export async function cancelSeason(
	athleteId: string,
	season: string,
	enrollments: EnrollmentInvoiceAdjustments[] = [],
): Promise<void> {
	await authFetch(`${BASE}/${athleteId}/cancel-season?${new URLSearchParams({ season })}`, {
		method: "POST",
		body: JSON.stringify({ enrollments }),
	});
}

/** Cancels the live enrollments, in every season, with the given invoice decisions, then archives. */
export async function archiveAthlete(
	athleteId: string,
	enrollments: EnrollmentInvoiceAdjustments[] = [],
): Promise<void> {
	await authFetch(`${BASE}/${athleteId}/archive`, {
		method: "POST",
		body: JSON.stringify({ enrollments }),
	});
}

/** The athlete's new guardian: an existing parent, or one created on the spot. */
export type GuardianTarget =
	| { parentId: string }
	| { newParent: CreateParentRequest }
	| { coachId: string; relation: string };

export async function changeGuardian(athleteId: string, target: GuardianTarget): Promise<void> {
	await authFetch(`${BASE}/${athleteId}/parent`, { method: "PUT", body: JSON.stringify(target) });
}

/** HARD_DELETED: the record is gone. ANONYMIZED: kept for the records, personal data stripped. */
export type ErasureOutcome = "HARD_DELETED" | "ANONYMIZED";

export async function deleteAthletePermanently(athleteId: string): Promise<ErasureOutcome> {
	const response = await authFetch(`${BASE}/${athleteId}/permanent`, { method: "DELETE" });
	return ((await response.json()) as { outcome: ErasureOutcome }).outcome;
}

export async function deleteParentPermanently(parentId: string): Promise<ErasureOutcome> {
	const response = await authFetch(`${API_BASE_URL}/api/v1/admin/parents/${parentId}/permanent`, {
		method: "DELETE",
	});
	return ((await response.json()) as { outcome: ErasureOutcome }).outcome;
}

export async function restoreAthlete(athleteId: string): Promise<void> {
	await authFetch(`${BASE}/${athleteId}/restore`, { method: "PUT" });
}

export async function fetchAthleteHistory(athleteId: string): Promise<AthleteEvent[]> {
	const response = await authFetch(`${BASE}/${athleteId}/history`);
	return response.json();
}

const seasonQuery = (season?: string) => (season ? `?${new URLSearchParams({ season })}` : "");

/** Active athletes with nothing live in [season] (the active one when left out). */
export async function fetchInactiveAthletes(season?: string): Promise<InactiveAthlete[]> {
	const response = await authFetch(`${BASE}/inactive${seasonQuery(season)}`);
	return response.json();
}

/**
 * Archives the picked athletes; returns how many were archived (those with something live in
 * [season] by now are skipped).
 */
export async function archiveInactiveAthletes(
	athleteIds: string[],
	season?: string,
): Promise<number> {
	const response = await authFetch(`${BASE}/archive-inactive${seasonQuery(season)}`, {
		method: "POST",
		body: JSON.stringify({ athleteIds }),
	});
	return ((await response.json()) as { archived: number }).archived;
}
