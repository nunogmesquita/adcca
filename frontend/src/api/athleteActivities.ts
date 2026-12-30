import type { InvoiceAdjustment, InvoiceToSettle } from "./adminNotifications";
import { authFetch } from "./authFetch";
import { API_BASE_URL, withQuery } from "./http";

const base = (athleteId: string) => `${API_BASE_URL}/api/v1/admin/athletes/${athleteId}/activities`;

export interface ActivityName {
	sport: string;
	level: string;
}

/** A team the athlete is in through one of their activities. */
export interface AthleteActivityTeam {
	teamId: string;
	activityId: string;
	name: string;
	level: string;
	jerseyNumber: number | null;
	position: string | null;
	/** The athlete is younger than the team's level asks. */
	playsUp: boolean;
}

export interface AthleteActivity extends ActivityName {
	enrollmentId: string;
	season: string;
	activityId: string;
	status: "ACTIVE" | "WAITLISTED";
	teams: AthleteActivityTeam[];
	/** The full activity this one turns into once it has a place. */
	waitingFor: ActivityName | null;
	/** What the athlete keeps until this one has a place. */
	replaces: (ActivityName & { enrollmentId: string })[];
}

/** What an athlete is enrolled in now. */
export interface AthleteActivities {
	/** The current season, then any later one already created. */
	seasons: string[];
	activities: AthleteActivity[];
	/** Whether the guardian's consents are on record; without them the club needs them on paper. */
	consentsOnFile: boolean;
}

export interface ActivityChoice extends ActivityName {
	activityId: string;
	/** WAITLIST: full, with a waiting list. BLOCK: full. */
	places: "ALLOW" | "WAITLIST" | "BLOCK";
	/** The athlete is already in it, or waiting for it. */
	enrolled: boolean;
	playsUp: boolean;
	/** The team a new athlete goes to unless another is picked. */
	defaultTeamId: string | null;
	/** Without any yet, its first one is created when the athlete joins. */
	hasTeams: boolean;
}

export interface TeamChoice extends ActivityName {
	teamId: string;
	activityId: string;
	name: string;
}

/** What one season offers the athlete, for the dialogs that add and edit an activity. */
export interface ActivityChoices {
	activities: ActivityChoice[];
	teams: TeamChoice[];
}

export interface ActivityChangeCost {
	monthlyBefore: number;
	monthlyAfter: number;
	/** The club fixed the fee, for the athlete or for this activity: it stays as it is. */
	fixedFee: "ATHLETE" | "ACTIVITY" | null;
	/** Fees are suspended: nothing is billed for now. */
	suspended: boolean;
	/** First month (yyyy-MM) billed at the new value; null when the season has none left. */
	billedFrom: string | null;
	/** What a new place costs in that first month; null for a place the athlete already had. */
	firstMonth: { month: string; amount: number; percentage: number } | null;
	/** What insurance and enrolment fee go up by. */
	initialFees: number;
	/** An invoice for it goes out today, as this month's have already gone. */
	invoicedToday: boolean;
	/** This month (yyyy-MM), when it is already billed at the old value and stays so. */
	alreadyBilledMonth: string | null;
}

/** What adding an activity, or changing one to another, does. */
export interface ActivityChangePreview {
	/** The activity is full: the athlete goes to its waiting list. */
	waitlisted: boolean;
	cost: ActivityChangeCost;
	/** The place left goes to the first on the waiting list. */
	promotes: boolean;
	/** What the athlete stays in until there is a place in the full activity. */
	keeps: ActivityName[];
	stopsWaitingFor: ActivityName[];
	/** Other activities, kept until now for a place in another, that end with this change. */
	ends: ActivityName[];
}

export interface ActivityRemovalPreview {
	monthlyBefore: number;
	monthlyAfter: number;
	promotes: boolean;
	/** Issued invoices from this month on that carry the activity, to decide on. */
	invoices: InvoiceToSettle[];
	/** It is the athlete's last activity. */
	athleteArchived: boolean;
	/** The guardian is left with no active athlete. */
	parentArchived: boolean;
	/** Camp enrolments and equipment orders in progress when the athlete is archived: not cancelled. */
	pendingPurchases: string[];
}

/** The problem `code` when the places in the activity changed since the dialog showed them. */
export const PLACES_CHANGED = "PLACES_CHANGED";

export async function fetchAthleteActivities(athleteId: string): Promise<AthleteActivities> {
	const response = await authFetch(base(athleteId));
	return response.json();
}

export async function fetchActivityChoices(
	athleteId: string,
	season: string,
): Promise<ActivityChoices> {
	const response = await authFetch(withQuery(`${base(athleteId)}/choices`, { season }));
	return response.json();
}

/** What joining [activityId] does, or changing [enrollmentId] to it. */
export async function previewActivityChange(
	athleteId: string,
	activityId: string,
	enrollmentId?: string,
): Promise<ActivityChangePreview> {
	const response = await authFetch(
		withQuery(`${base(athleteId)}/preview`, { activityId, enrollmentId }),
	);
	return response.json();
}

export interface ChangeAthleteActivityRequest {
	activityId: string;
	/** All the teams the athlete has through it from now on. */
	teamIds: string[];
	/** What the preview said: the server refuses the change if the places changed since. */
	waitlisted: boolean;
}

export interface AddAthleteActivityRequest extends ChangeAthleteActivityRequest {
	/** The club has the guardian's consents on paper; needed when none are on record. */
	paperConsents: boolean;
}

export async function addAthleteActivity(
	athleteId: string,
	request: AddAthleteActivityRequest,
): Promise<void> {
	await authFetch(base(athleteId), { method: "POST", body: JSON.stringify(request) });
}

/** Changes what an enrolment is for, or only its teams when the activity stays the same. */
export async function changeAthleteActivity(
	athleteId: string,
	enrollmentId: string,
	request: ChangeAthleteActivityRequest,
): Promise<void> {
	await authFetch(`${base(athleteId)}/${enrollmentId}`, {
		method: "PUT",
		body: JSON.stringify(request),
	});
}

export async function fetchActivityRemoval(
	athleteId: string,
	enrollmentId: string,
): Promise<ActivityRemovalPreview> {
	const response = await authFetch(`${base(athleteId)}/${enrollmentId}/removal`);
	return response.json();
}

/** Cancels the enrolment with a decision per invoice, and archives an athlete left without any. */
export async function removeAthleteActivity(
	athleteId: string,
	enrollmentId: string,
	adjustments: InvoiceAdjustment[],
): Promise<void> {
	await authFetch(`${base(athleteId)}/${enrollmentId}/removal`, {
		method: "POST",
		body: JSON.stringify({ adjustments }),
	});
}
