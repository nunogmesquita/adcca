import { authFetch } from "./authFetch";
import type { MoveSummary } from "./coachMoves";
import { API_BASE_URL } from "./http";

export interface GamePlanMove {
	move: MoveSummary;
	note: string | null;
	/** The caderno chapter that shows the move, when one does. */
	chapter: string | null;
}

export interface GamePlan {
	/** False while nothing was saved for this game. */
	exists: boolean;
	version: number | null;
	opponentNote: string | null;
	/** True from kickoff: the moves no longer follow changes in the library. */
	kickedOff: boolean;
	moves: GamePlanMove[];
}

const base = (teamId: string, eventId: string) =>
	`${API_BASE_URL}/api/v1/admin/coaches/my-teams/${teamId}/calendar/events/${eventId}/game-plan`;

export async function fetchGamePlan(teamId: string, eventId: string): Promise<GamePlan> {
	const response = await authFetch(base(teamId, eventId));
	return response.json();
}

export async function saveGamePlan(
	teamId: string,
	eventId: string,
	version: number | null,
	opponentNote: string | null,
	moves: { moveId: string; note: string | null }[],
): Promise<GamePlan> {
	const response = await authFetch(base(teamId, eventId), {
		method: "PUT",
		body: JSON.stringify({ version, opponentNote, moves }),
	});
	return response.json();
}
