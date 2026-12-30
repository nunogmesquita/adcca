import { type ExerciseContent, type ExerciseSummary, NO_DETAILS } from "@/api/coachLibrary";

/** Test data: an exercise as the library and a training plan hold it. */
export const exerciseContent = (over: Partial<ExerciseContent> = {}): ExerciseContent => ({
	name: "Rondo 4x2",
	part: "INITIAL",
	form: null,
	space: null,
	players: 6,
	playersMax: null,
	constraints: null,
	objectives: null,
	description: null,
	durationSeconds: 600,
	repetitions: 2,
	restSeconds: null,
	diagramDocumentId: null,
	diagramUrl: null,
	details: NO_DETAILS,
	...over,
});

/** That exercise in the library's list. */
export const exerciseSummary = (over: Partial<ExerciseSummary> = {}): ExerciseSummary => ({
	id: "e1",
	name: "Rondo 4x2",
	part: "INITIAL",
	players: 6,
	playersMax: null,
	durationSeconds: 600,
	objectives: null,
	diagramUrl: null,
	authorName: "Rita",
	authorId: "c1",
	updatedAt: "2026-10-16T10:00:00Z",
	...over,
});
