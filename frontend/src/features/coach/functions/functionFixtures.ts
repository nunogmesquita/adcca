import type { FunctionColumn, FunctionDoc } from "@/api/coachTeams";

/** Test data: the head coach's column. */
export const headCoach: FunctionColumn = {
	id: "c1",
	coachId: "c1",
	name: "Ana Reis",
	functions: [{ function: "TREINADOR_PRINCIPAL", label: null }],
	vacant: false,
};

/** A role copied from another team that nobody has here. */
export const vacantRole: FunctionColumn = {
	id: "v-1",
	coachId: null,
	name: "Delegado",
	functions: [],
	vacant: true,
};

/** A game's functions, with no tasks and not saved yet. */
export const functionDoc = (over: Partial<FunctionDoc> = {}): FunctionDoc => ({
	kind: "GAME",
	version: null,
	override: false,
	moments: [
		{ id: "m1", name: "Pré-jogo" },
		{ id: "m2", name: "Intervalo" },
	],
	columns: [headCoach, vacantRole],
	cells: {},
	notes: "",
	updatedAt: null,
	updatedByName: null,
	...over,
});
