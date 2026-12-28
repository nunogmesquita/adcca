import { t } from "@/i18n";
import { authFetch } from "./authFetch";
import type { DiagramFrame } from "./coachMoves";
import { API_BASE_URL } from "./http";
import { type UploadedFile, uploadThroughPresignedUrl } from "./presignedUpload";

export type UtPart = "INITIAL" | "MAIN" | "FINAL";

export const UT_PARTS: readonly UtPart[] = ["INITIAL", "MAIN", "FINAL"];

export type FpfCategory =
	| "ATAQUE"
	| "DEFESA"
	| "TRANSICOES"
	| "ESQUEMAS_TATICOS"
	| "GERAL"
	| "GUARDA_REDES";

export type TaskType = "GAME_BASED" | "ISOLATED";

/** The club's training material an exercise can ask for, in the order it is offered. */
export const MATERIAL_ITEMS = [
	"BOLAS",
	"CONES",
	"SINALIZADORES",
	"COLETES",
	"MINI_BALIZAS",
	"BALIZAS",
	"ESTACAS",
	"ARCOS",
	"BARREIRAS",
	"ESCADA_COORDENACAO",
	"ELASTICOS",
	"BOLAS_MEDICINAIS",
	"BANCO",
] as const;
export type MaterialItem = (typeof MATERIAL_ITEMS)[number];

/** How many of one item an exercise needs. */
export interface ExerciseMaterial {
	item: MaterialItem;
	quantity: number;
}

/** What an exercise trains and how it is set up. */
export interface ExerciseDetails {
	fpfCategory: FpfCategory | null;
	moment: string | null;
	numericalRelation: string | null;
	lengthMeters: number | null;
	widthMeters: number | null;
	taskType: TaskType | null;
	/** From 1, fully controlled, to 5, like a game. */
	controlChaos: number | null;
	contact: boolean | null;
	/** A goalkeeper's exercise rather than one for field players; futsal only. */
	goalkeeper: boolean;
}

export const NO_DETAILS: ExerciseDetails = {
	fpfCategory: null,
	moment: null,
	numericalRelation: null,
	lengthMeters: null,
	widthMeters: null,
	taskType: null,
	controlChaos: null,
	contact: null,
	goalkeeper: false,
};

/** What an exercise says, in the library and in a training plan. */
export interface ExerciseInput {
	name: string;
	part: UtPart;
	form: string | null;
	space: string | null;
	players: number | null;
	/** The upper end when it is a range; players is then the lower one. */
	playersMax: number | null;
	constraints: string | null;
	objectives: string | null;
	description: string | null;
	/** What it needs, one entry per item; missing in plans saved before it existed. */
	materials?: ExerciseMaterial[];
	durationSeconds: number | null;
	repetitions: number | null;
	restSeconds: number | null;
	diagramDocumentId: string | null;
	/** The diagram as drawn in the app; the document is then its picture. */
	drawing?: DiagramFrame | null;
	details: ExerciseDetails;
	/** The library it goes in, on create (futsal when left out); it never changes afterwards. */
	sport?: string;
}

export interface ExerciseContent extends ExerciseInput {
	diagramUrl: string | null;
}

export interface ExerciseSummary {
	id: string;
	name: string;
	part: UtPart;
	players: number | null;
	playersMax: number | null;
	durationSeconds: number | null;
	objectives: string | null;
	diagramUrl: string | null;
	authorName: string | null;
	authorId: string | null;
	updatedAt: string;
	sport?: string;
	goalkeeper?: boolean;
	/** Starred by this coach: theirs come first. */
	favourite?: boolean;
}

export interface Exercise extends ExerciseContent {
	id: string;
	currentVersion: number;
	authorName: string | null;
	authorId: string | null;
	/** Who last changed it. */
	lastEditorName: string | null;
	updatedAt: string;
}

export interface ExerciseFilters {
	players?: number;
	authorId?: string;
	q?: string;
	/** Each sport has its own library. */
	sport?: string;
	/** Goalkeepers' exercises, field players' ones, or both when left out. */
	goalkeeper?: boolean;
	/** Only those the coach starred. */
	favourite?: boolean;
}

export type UploadedDiagram = UploadedFile;

const BASE = `${API_BASE_URL}/api/v1/coach/exercises`;

export async function fetchExercises(filters: ExerciseFilters = {}): Promise<ExerciseSummary[]> {
	const params = new URLSearchParams();
	if (filters.players != null) params.set("players", String(filters.players));
	if (filters.authorId) params.set("authorId", filters.authorId);
	if (filters.q?.trim()) params.set("q", filters.q.trim());
	if (filters.sport) params.set("sport", filters.sport);
	if (filters.goalkeeper != null) params.set("goalkeeper", String(filters.goalkeeper));
	if (filters.favourite) params.set("favourite", "true");
	const query = params.toString();
	const response = await authFetch(query ? `${BASE}?${query}` : BASE);
	return response.json();
}

export async function fetchExercise(id: string): Promise<Exercise> {
	const response = await authFetch(`${BASE}/${id}`);
	return response.json();
}

export async function createExercise(input: ExerciseInput): Promise<Exercise> {
	const response = await authFetch(BASE, { method: "POST", body: JSON.stringify(input) });
	return response.json();
}

export async function updateExercise(id: string, input: ExerciseInput): Promise<Exercise> {
	const response = await authFetch(`${BASE}/${id}`, { method: "PUT", body: JSON.stringify(input) });
	return response.json();
}

export async function deleteExercise(id: string): Promise<void> {
	await authFetch(`${BASE}/${id}`, { method: "DELETE" });
}

/** Stars an exercise for this coach alone, or takes the star off. */
export async function setFavourite(id: string, favourite: boolean): Promise<void> {
	await authFetch(`${BASE}/${id}/favourite`, { method: favourite ? "PUT" : "DELETE" });
}

/** Deletes several exercises at once. */
export async function deleteExercises(ids: readonly string[]): Promise<void> {
	await authFetch(`${BASE}/delete`, { method: "POST", body: JSON.stringify({ ids }) });
}

/** Everything about several exercises, in the order asked for. */
export async function fetchExerciseDetails(ids: readonly string[]): Promise<Exercise[]> {
	const response = await authFetch(`${BASE}/details`, {
		method: "POST",
		body: JSON.stringify({ ids }),
	});
	return response.json();
}

/** Uploads a diagram; the exercise then points at its document. */
export function uploadDiagram(file: File): Promise<UploadedDiagram> {
	return uploadThroughPresignedUrl(
		`${BASE}/diagrams`,
		file,
		t("coach.library.diagram.errorUpload"),
	);
}
