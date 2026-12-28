import { authFetch } from "./authFetch";
import type { MaterialItem } from "./coachLibrary";
import { API_BASE_URL } from "./http";

export type CourtView = "FULL" | "HALF_ATTACK" | "HALF_DEFENCE";
/** Whose a player is, which is also its colour: ours red, theirs orange. Only exercises have the others. */
export const PLAYER_SIDES = ["OURS", "THEIRS", "BLUE", "GREEN", "PINK"] as const;
export type PlayerSide = (typeof PLAYER_SIDES)[number];
export const MAX_TEAM_NAME = 20;
/** Pass is solid, run dashed, dribble wavy and shot a double line. A line has no head and nobody follows it. */
export type ArrowStyle = "PASS" | "RUN" | "DRIBBLE" | "SHOT" | "LINE";
export type DiagramItemKind = "PLAYER" | "BALL" | "ARROW" | "BLOCK" | "ZONE" | "TEXT" | "OBJECT";

/** The training material that has a picture on the court, in the order it is offered. */
export const DRAWN_MATERIALS = [
	"BALIZAS",
	"MINI_BALIZAS",
	"BARREIRAS",
	"ESCADA_COORDENACAO",
	"SINALIZADORES",
	"CONES",
	"ESTACAS",
	"ARCOS",
	"BANCO",
] as const satisfies readonly MaterialItem[];
export type DrawnMaterial = (typeof DRAWN_MATERIALS)[number];

/**
 * One thing on a court diagram, in metres from the top-left corner of a 40×20 court: x along the
 * length, y across. Each kind uses only some of the fields, as the backend's `DiagramItem` says.
 */
export interface DiagramItem {
	kind: DiagramItemKind;
	x: number;
	y: number;
	side?: PlayerSide | null;
	label?: string | null;
	number?: number | null;
	style?: ArrowStyle | null;
	toX?: number | null;
	toY?: number | null;
	/** How far an arrow bows out from the straight line, in metres; sign picks the side. */
	bend?: number | null;
	/** A block's turn, in degrees. */
	angle?: number | null;
	w?: number | null;
	h?: number | null;
	text?: string | null;
	/** What an object is; only exercises have training material on the court. */
	material?: DrawnMaterial | null;
}

/** One step of a move: a diagram and a line saying what happens in it. */
export interface DiagramFrame {
	view: CourtView;
	note: string | null;
	items: DiagramItem[];
	/** Who the players of a colour are, as "Joker"; only in exercises. */
	teamNames?: Partial<Record<PlayerSide, string>> | null;
}

export const MAX_FRAMES = 12;
export const MAX_ITEMS = 40;
/** How fast a move can play; 1 is the usual pace. */
export const MOVE_SPEEDS = [0.5, 0.75, 1, 1.25, 1.5, 1.75, 2] as const;

export interface MoveInput {
	title: string;
	moment: string;
	tactic: string | null;
	keyPoints: string[];
	frames: DiagramFrame[];
	principles: string[];
	exerciseIds: string[];
	imageDocumentId: string | null;
	/** One of [MOVE_SPEEDS]. */
	speed: number;
}

export interface MoveSummary {
	id: string;
	title: string;
	moment: string;
	tactic: string | null;
	keyPoints: string[];
	frames: DiagramFrame[];
	principles: string[];
	imageUrl: string | null;
	authorName: string | null;
	authorId: string | null;
	forkedFromId: string | null;
	updatedAt: string;
}

export interface MoveVersion {
	versionNo: number;
	authorName: string | null;
	createdAt: string;
	title: string;
}

export interface Move extends MoveInput {
	id: string;
	imageUrl: string | null;
	forkedFromId: string | null;
	currentVersion: number;
	authorName: string | null;
	authorId: string | null;
	lastEditorName: string | null;
	updatedAt: string;
	/** Whether this coach may overwrite it; otherwise they copy it. */
	canEdit: boolean;
	versions: MoveVersion[];
}

export interface MoveFilters {
	moment?: string;
	exerciseId?: string;
	authorId?: string;
	q?: string;
}

const BASE = `${API_BASE_URL}/api/v1/coach/moves`;

export async function fetchMoves(filters: MoveFilters = {}): Promise<MoveSummary[]> {
	const params = new URLSearchParams();
	for (const [key, value] of Object.entries(filters)) {
		if (value) params.set(key, value);
	}
	const query = params.toString();
	const response = await authFetch(query ? `${BASE}?${query}` : BASE);
	return response.json();
}

export async function fetchMove(id: string): Promise<Move> {
	const response = await authFetch(`${BASE}/${id}`);
	return response.json();
}

export async function createMove(input: MoveInput): Promise<Move> {
	const response = await authFetch(BASE, { method: "POST", body: JSON.stringify(input) });
	return response.json();
}

export async function updateMove(id: string, input: MoveInput): Promise<Move> {
	const response = await authFetch(`${BASE}/${id}`, { method: "PUT", body: JSON.stringify(input) });
	return response.json();
}

export async function restoreMove(id: string, versionNo: number): Promise<Move> {
	const response = await authFetch(`${BASE}/${id}/versions/${versionNo}/restore`, {
		method: "POST",
	});
	return response.json();
}

/** A new move of this coach's with the same content, to change without touching the original. */
export async function copyMove(id: string): Promise<Move> {
	const response = await authFetch(`${BASE}/${id}/copy`, { method: "POST" });
	return response.json();
}

export async function deleteMove(id: string): Promise<void> {
	await authFetch(`${BASE}/${id}`, { method: "DELETE" });
}
