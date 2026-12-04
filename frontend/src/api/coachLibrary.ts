import { t } from "@/i18n";
import { authFetch } from "./authFetch";
import { API_BASE_URL } from "./http";
import { type UploadedFile, uploadThroughPresignedUrl } from "./presignedUpload";

export type UtPart = "INITIAL" | "MAIN" | "FINAL";

export const UT_PARTS: readonly UtPart[] = ["INITIAL", "MAIN", "FINAL"];

export const FPF_CATEGORIES = [
	"ATAQUE",
	"DEFESA",
	"TRANSICOES",
	"ESQUEMAS_TATICOS",
	"GERAL",
	"GUARDA_REDES",
] as const;
export type FpfCategory = (typeof FPF_CATEGORIES)[number];

export const TASK_TYPES = ["GAME_BASED", "ISOLATED"] as const;
export type TaskType = (typeof TASK_TYPES)[number];

/** What an exercise trains, in the Referencial's codes, and how it is set up. */
export interface ExerciseDetails {
	fpfCategory: FpfCategory | null;
	moment: string | null;
	principles: string[];
	fundamentos: string[];
	actions: string[];
	numericalRelation: string | null;
	lengthMeters: number | null;
	widthMeters: number | null;
	taskType: TaskType | null;
	/** From 1, fully controlled, to 5, like a game. */
	controlChaos: number | null;
	contact: boolean | null;
}

export const NO_DETAILS: ExerciseDetails = {
	fpfCategory: null,
	moment: null,
	principles: [],
	fundamentos: [],
	actions: [],
	numericalRelation: null,
	lengthMeters: null,
	widthMeters: null,
	taskType: null,
	controlChaos: null,
	contact: null,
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
	durationMinutes: number | null;
	repetitions: number | null;
	restSeconds: number | null;
	diagramDocumentId: string | null;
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
	durationMinutes: number | null;
	objectives: string | null;
	diagramUrl: string | null;
	authorName: string | null;
	authorId: string | null;
	updatedAt: string;
	/** False until it says what moment and principle it trains. */
	classified: boolean;
	principles: string[];
	sport?: string;
}

export interface ExerciseVersion {
	versionNo: number;
	authorName: string | null;
	createdAt: string;
	name: string;
}

export interface Exercise extends ExerciseContent {
	id: string;
	currentVersion: number;
	authorName: string | null;
	authorId: string | null;
	/** Who last changed it. */
	lastEditorName: string | null;
	updatedAt: string;
	versions: ExerciseVersion[];
}

export interface ExerciseFilters {
	part?: UtPart;
	players?: number;
	authorId?: string;
	q?: string;
	moment?: string;
	principle?: string;
	/** Each sport has its own library. */
	sport?: string;
}

export type UploadedDiagram = UploadedFile;

const BASE = `${API_BASE_URL}/api/v1/coach/exercises`;

export async function fetchExercises(filters: ExerciseFilters = {}): Promise<ExerciseSummary[]> {
	const params = new URLSearchParams();
	if (filters.part) params.set("part", filters.part);
	if (filters.players != null) params.set("players", String(filters.players));
	if (filters.authorId) params.set("authorId", filters.authorId);
	if (filters.q?.trim()) params.set("q", filters.q.trim());
	if (filters.moment) params.set("moment", filters.moment);
	if (filters.principle) params.set("principle", filters.principle);
	if (filters.sport) params.set("sport", filters.sport);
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

export async function restoreExercise(id: string, versionNo: number): Promise<Exercise> {
	const response = await authFetch(`${BASE}/${id}/versions/${versionNo}/restore`, {
		method: "POST",
	});
	return response.json();
}

export async function deleteExercise(id: string): Promise<void> {
	await authFetch(`${BASE}/${id}`, { method: "DELETE" });
}

/** Uploads a diagram; the exercise then points at its document. */
export function uploadDiagram(file: File): Promise<UploadedDiagram> {
	return uploadThroughPresignedUrl(
		`${BASE}/diagrams`,
		file,
		t("coach.library.diagram.errorUpload"),
	);
}
