import { authFetch } from "./authFetch";
import type { MoveSummary } from "./coachMoves";
import { API_BASE_URL } from "./http";

/** A chapter as it is saved: the moves by id, in order. */
export interface PlaybookChapterInput {
	id: string;
	title: string;
	subtitle: string | null;
	principles: string[];
	body: string | null;
	moveIds: string[];
}

export interface PlaybookChapter {
	id: string;
	title: string;
	subtitle: string | null;
	principles: string[];
	body: string | null;
	moves: MoveSummary[];
}

export interface Playbook {
	/** False while the team has saved nothing and this is the suggested start. */
	exists: boolean;
	version: number | null;
	teamName: string;
	season: string;
	title: string;
	chapters: PlaybookChapter[];
}

/** Another caderno this coach can start from: last season's, or another team's. */
export interface PlaybookSource {
	teamId: string;
	teamName: string;
	season: string;
	chapters: number;
	moves: number;
}

const base = (teamId: string) => `${API_BASE_URL}/api/v1/admin/coaches/my-teams/${teamId}/playbook`;

export async function fetchPlaybook(teamId: string): Promise<Playbook> {
	const response = await authFetch(base(teamId));
	return response.json();
}

export async function savePlaybook(
	teamId: string,
	version: number | null,
	title: string,
	chapters: PlaybookChapterInput[],
): Promise<Playbook> {
	const response = await authFetch(base(teamId), {
		method: "PUT",
		body: JSON.stringify({ version, title, chapters }),
	});
	return response.json();
}

export async function fetchPlaybookSources(teamId: string): Promise<PlaybookSource[]> {
	const response = await authFetch(`${base(teamId)}/sources`);
	return response.json();
}

export async function copyPlaybook(teamId: string, fromTeamId: string): Promise<Playbook> {
	const response = await authFetch(`${base(teamId)}/copy?from=${fromTeamId}`, { method: "POST" });
	return response.json();
}

/** The chapters as they are saved, from the chapters as they are shown. */
export function chapterInputs(chapters: PlaybookChapter[]): PlaybookChapterInput[] {
	return chapters.map(({ moves, ...chapter }) => ({ ...chapter, moveIds: moves.map((m) => m.id) }));
}
