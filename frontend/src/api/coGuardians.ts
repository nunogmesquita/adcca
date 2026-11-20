import { authFetch } from "./authFetch";
import { API_BASE_URL } from "./http";
import type { CreateParentRequest } from "./parents";

const BASE = `${API_BASE_URL}/api/v1/admin/athletes`;

/** Someone besides the main guardian who follows the athlete in the parent portal. */
export interface CoGuardian {
	parentId: string;
	name: string;
	email: string;
	phone: string | null;
	relation: string;
	addedAt: string | null;
	addedBy: string | null;
}

/** An existing parent record, or a new person (a known email reuses its record). */
export type CoGuardianTarget = { parentId: string } | { newParent: CreateParentRequest };

export async function fetchCoGuardians(athleteId: string): Promise<CoGuardian[]> {
	const response = await authFetch(`${BASE}/${athleteId}/co-guardians`);
	return response.json();
}

export async function addCoGuardian(
	athleteId: string,
	target: CoGuardianTarget,
): Promise<CoGuardian> {
	const response = await authFetch(`${BASE}/${athleteId}/co-guardians`, {
		method: "POST",
		body: JSON.stringify(target),
	});
	return response.json();
}

export async function removeCoGuardian(athleteId: string, parentId: string): Promise<void> {
	await authFetch(`${BASE}/${athleteId}/co-guardians/${parentId}`, { method: "DELETE" });
}

/** The co-guardian becomes the main guardian, and the main guardian a co-guardian. */
export async function promoteCoGuardian(athleteId: string, parentId: string): Promise<void> {
	await authFetch(`${BASE}/${athleteId}/co-guardians/${parentId}/promote`, { method: "POST" });
}
