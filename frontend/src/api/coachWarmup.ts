import { authFetch } from "./authFetch";
import type { ImportSource } from "./coachTeams";
import { API_BASE_URL } from "./http";

/** A timed block of a warm-up: free text, or a copy of a library exercise. */
export interface WarmupBlock {
	title: string;
	text: string | null;
	minutes: number;
	sourceExerciseId: string | null;
	/** The goalkeepers and the team do this block together. */
	joined: boolean;
}

export interface WarmupContent {
	field: WarmupBlock[];
	goalkeeper: WarmupBlock[];
}

export type WarmupTrack = keyof WarmupContent;

export interface Warmup {
	/** False while the team has saved nothing and this is the suggested warm-up. */
	exists: boolean;
	/** True when this game has its own version. */
	override: boolean;
	version: number | null;
	content: WarmupContent;
}

const base = (teamId: string) => `${API_BASE_URL}/api/v1/admin/coaches/my-teams/${teamId}/warmup`;
const query = (eventId?: string) => (eventId ? `?eventId=${eventId}` : "");

/** The team's warm-up, or what one game follows when given its id. */
export async function fetchWarmup(teamId: string, eventId?: string): Promise<Warmup> {
	const response = await authFetch(`${base(teamId)}${query(eventId)}`);
	return response.json();
}

export async function saveWarmup(
	teamId: string,
	content: WarmupContent,
	version: number | null,
	eventId?: string,
): Promise<Warmup> {
	const response = await authFetch(`${base(teamId)}${query(eventId)}`, {
		method: "PUT",
		body: JSON.stringify({ version, ...content }),
	});
	return response.json();
}

/** Drops one game's own version, so the game follows the team's warm-up again. */
export async function deleteWarmupOverride(teamId: string, eventId: string): Promise<void> {
	await authFetch(`${base(teamId)}/override${query(eventId)}`, { method: "DELETE" });
}

/** Teams of the same sport, any season and any coach, with a warm-up of their own to import. */
export async function fetchWarmupSources(teamId: string): Promise<ImportSource[]> {
	const response = await authFetch(`${base(teamId)}/sources`);
	return response.json();
}

/** Replaces the team's warm-up with a copy of team [fromTeamId]'s. */
export async function importWarmup(teamId: string, fromTeamId: string): Promise<Warmup> {
	const response = await authFetch(`${base(teamId)}/copy?from=${fromTeamId}`, { method: "POST" });
	return response.json();
}
