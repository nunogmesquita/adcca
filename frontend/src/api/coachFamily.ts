import { authFetch } from "./authFetch";
import type { Gender } from "./coaches";
import { API_BASE_URL } from "./http";

const BASE = `${API_BASE_URL}/api/v1/admin/coaches`;

export interface CoachFamilyChild {
	athleteId: string;
	name: string;
	gender: string;
	archived: boolean;
	/** An admin recorded this athlete as the coach's child. */
	linked: boolean;
	/** The coach is the athlete's guardian, so only changing the guardian removes this. */
	guardian: boolean;
	/** Signed link to the athlete's photo; null when there is none. */
	photoUrl: string | null;
}

export interface CoachGuardianRecord {
	parentId: string;
	name: string;
}

export interface CoachFamily {
	children: CoachFamilyChild[];
	guardianRecords: CoachGuardianRecord[];
}

export interface FamilyCoach {
	coachId: string;
	name: string;
	active: boolean;
	linked: boolean;
	guardian: boolean;
	/** Decides Treinador or Treinadora; null on older records. */
	gender: Gender | null;
	/** Signed link to the coach's photo; null when there is none. */
	photoUrl?: string | null;
}

export interface AthleteCoachFamily {
	coaches: FamilyCoach[];
	/** Whether the athlete's guardian already gets the coach-child discount. */
	discountApplies: boolean;
}

export interface GuardianCoaches {
	parentId: string;
	coaches: FamilyCoach[];
}

export async function fetchCoachFamily(coachId: string): Promise<CoachFamily> {
	const response = await authFetch(`${BASE}/${coachId}/family`);
	return response.json();
}

export async function fetchAthleteCoachFamily(athleteId: string): Promise<AthleteCoachFamily> {
	const response = await authFetch(`${BASE}/family/athletes/${athleteId}`);
	return response.json();
}

/** Every guardian who is also a coach. */
export async function fetchGuardianCoaches(): Promise<GuardianCoaches[]> {
	const response = await authFetch(`${BASE}/family/parents`);
	return response.json();
}

/** Links an athlete as a coach's child; with an active coach, their guardian gets the discount. */
export async function linkCoachChild(coachId: string, athleteId: string): Promise<void> {
	await authFetch(`${BASE}/${coachId}/children`, {
		method: "POST",
		headers: { "Content-Type": "application/json" },
		body: JSON.stringify({ athleteId }),
	});
}

export async function unlinkCoachChild(coachId: string, athleteId: string): Promise<void> {
	await authFetch(`${BASE}/${coachId}/children/${athleteId}`, { method: "DELETE" });
}
