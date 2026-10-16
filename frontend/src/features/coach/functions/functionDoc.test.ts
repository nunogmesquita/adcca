import { describe, expect, it } from "vitest";
import type { FunctionDoc } from "@/api/coachTeams";
import {
	addMoment,
	addVacantColumn,
	moveMoment,
	printableTasks,
	removeMoment,
	removeVacantColumn,
	renameMoment,
	renameVacantColumn,
	saveProblem,
	setTasks,
	toSaveRequest,
} from "./functionDoc";

const doc: FunctionDoc = {
	kind: "GAME",
	version: 3,
	moments: [
		{ id: "m1", name: "Pré-jogo" },
		{ id: "m2", name: "Intervalo" },
	],
	columns: [
		{ id: "c1", coachId: "c1", name: "Ana", functions: [], vacant: false },
		{ id: "v-1", coachId: null, name: "Delegado", functions: [], vacant: true },
	],
	cells: { m1: { c1: ["Bolas"], "v-1": ["Fichas"] }, m2: { c1: ["Água"] } },
	notes: "",
	updatedAt: null,
	updatedByName: null,
};

describe("functionDoc", () => {
	it("adds a moment at the end with a fresh id", () => {
		const next = addMoment(doc, "Fim do jogo");
		expect(next.moments.map((m) => m.name)).toEqual(["Pré-jogo", "Intervalo", "Fim do jogo"]);
		expect(new Set(next.moments.map((m) => m.id)).size).toBe(3);
	});

	it("renames a moment", () => {
		expect(renameMoment(doc, "m2", "Meio").moments[1].name).toBe("Meio");
	});

	it("removing a moment drops its tasks", () => {
		const next = removeMoment(doc, "m1");
		expect(next.moments.map((m) => m.id)).toEqual(["m2"]);
		expect(next.cells.m1).toBeUndefined();
		expect(next.cells.m2).toEqual(doc.cells.m2);
	});

	it("moves a moment up and down but not past the ends", () => {
		expect(moveMoment(doc, "m2", -1).moments.map((m) => m.id)).toEqual(["m2", "m1"]);
		expect(moveMoment(doc, "m1", 1).moments.map((m) => m.id)).toEqual(["m2", "m1"]);
		expect(moveMoment(doc, "m1", -1)).toBe(doc);
		expect(moveMoment(doc, "m2", 1)).toBe(doc);
	});

	it("sets the tasks of one cell without touching the others", () => {
		const next = setTasks(doc, "m2", "v-1", ["Nova"]);
		expect(next.cells.m2).toEqual({ c1: ["Água"], "v-1": ["Nova"] });
		expect(next.cells.m1).toEqual(doc.cells.m1);
	});

	it("adds a vacant column with an id the server accepts", () => {
		const next = addVacantColumn(doc, "Scout");
		const added = next.columns[2];
		expect(added).toMatchObject({ coachId: null, name: "Scout", vacant: true });
		expect(added.id.startsWith("v-")).toBe(true);
	});

	it("only renames and removes vacant columns", () => {
		expect(renameVacantColumn(doc, "v-1", "Delegado 2").columns[1].name).toBe("Delegado 2");
		expect(renameVacantColumn(doc, "c1", "X").columns[0].name).toBe("Ana");
		const removed = removeVacantColumn(doc, "v-1");
		expect(removed.columns.map((c) => c.id)).toEqual(["c1"]);
		expect(removed.cells.m1).toEqual({ c1: ["Bolas"] });
		expect(removeVacantColumn(doc, "c1").columns).toHaveLength(2);
	});

	it("sends people by id and vacant columns by label, with the version", () => {
		const request = toSaveRequest(addVacantColumn(doc, "  Scout "));
		expect(request.version).toBe(3);
		expect(request.columns[0]).toEqual({ id: "c1", coachId: "c1", label: null });
		expect(request.columns[1]).toEqual({ id: "v-1", coachId: null, label: "Delegado" });
		expect(request.columns[2].label).toBe("Scout");
	});

	it("is not saveable with a nameless moment or vacant column", () => {
		expect(saveProblem(doc)).toBeNull();
		expect(saveProblem(renameMoment(doc, "m1", " "))).toBe("moment");
		expect(saveProblem({ ...doc, moments: [] })).toBe("moment");
		expect(saveProblem(renameVacantColumn(doc, "v-1", ""))).toBe("column");
	});

	it("prints only the tasks that have text", () => {
		expect(printableTasks(setTasks(doc, "m1", "c1", ["A", " ", "B"]), "m1", "c1")).toEqual([
			"A",
			"B",
		]);
		expect(printableTasks(doc, "m2", "v-1")).toEqual([]);
	});
});
