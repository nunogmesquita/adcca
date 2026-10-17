import { t } from "@/i18n";
import { authFetch } from "./authFetch";
import { API_BASE_URL, throwIfNotOk } from "./http";

export type UtPart = "INITIAL" | "MAIN" | "FINAL";

export const UT_PARTS: readonly UtPart[] = ["INITIAL", "MAIN", "FINAL"];

/** What an exercise says, in the library and in a training plan. */
export interface ExerciseInput {
	name: string;
	part: UtPart;
	form: string | null;
	space: string | null;
	players: number | null;
	constraints: string | null;
	objectives: string | null;
	description: string | null;
	durationMinutes: number | null;
	repetitions: number | null;
	restSeconds: number | null;
	diagramDocumentId: string | null;
}

export interface ExerciseContent extends ExerciseInput {
	diagramUrl: string | null;
}

export interface ExerciseSummary {
	id: string;
	name: string;
	part: UtPart;
	players: number | null;
	durationMinutes: number | null;
	objectives: string | null;
	diagramUrl: string | null;
	authorName: string | null;
	authorId: string | null;
	updatedAt: string;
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
}

export interface UploadedDiagram {
	documentId: string;
	url: string | null;
}

const BASE = `${API_BASE_URL}/api/v1/coach/exercises`;

export async function fetchExercises(filters: ExerciseFilters = {}): Promise<ExerciseSummary[]> {
	const params = new URLSearchParams();
	if (filters.part) params.set("part", filters.part);
	if (filters.players != null) params.set("players", String(filters.players));
	if (filters.authorId) params.set("authorId", filters.authorId);
	if (filters.q?.trim()) params.set("q", filters.q.trim());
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

/** Uploads a diagram straight to storage and confirms it; the exercise then points at its document. */
export async function uploadDiagram(file: File): Promise<UploadedDiagram> {
	const request = await authFetch(`${BASE}/diagrams/upload-url`, {
		method: "POST",
		body: JSON.stringify({ fileName: file.name, contentType: file.type, fileSize: file.size }),
	});
	const { documentId, uploadUrl } = (await request.json()) as {
		documentId: string;
		uploadUrl: string;
	};
	// Straight to S3 with the presigned URL: its signature covers this exact Content-Type.
	const put = await fetch(uploadUrl, {
		method: "PUT",
		headers: { "Content-Type": file.type },
		body: file,
	});
	await throwIfNotOk(put, t("coach.library.diagram.errorUpload"));
	const confirmed = await authFetch(`${BASE}/diagrams/${documentId}/confirm`, { method: "POST" });
	const document = (await confirmed.json()) as { downloadUrl: string | null };
	return { documentId, url: document.downloadUrl };
}
