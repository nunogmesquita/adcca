import { describe, expect, it } from "vitest";
import type { ExerciseContent } from "@/api/coachLibrary";
import type { UtPlan } from "@/api/coachPlans";
import {
	addExercise,
	type DraftExercise,
	draftFromPlan,
	draftFromTemplate,
	emptyDraft,
	fitAgainst,
	fromLibrary,
	inOrder,
	isDirty,
	moveExercise,
	partMinutes,
	planMaterials,
	plannedLoad,
	removeExercise,
	replaceExercise,
	toggleNotDone,
	toSaveInput,
	toTemplateInput,
	totalMinutes,
	volumes,
} from "./utPlan";

const content = (over: Partial<ExerciseContent> = {}): ExerciseContent => ({
	name: "Ex",
	part: "MAIN",
	form: null,
	space: null,
	players: null,
	constraints: null,
	objectives: null,
	description: null,
	durationMinutes: 10,
	repetitions: 2,
	restSeconds: null,
	diagramDocumentId: null,
	diagramUrl: null,
	...over,
});

const ex = (key: string, over: Partial<ExerciseContent> = {}): DraftExercise => ({
	key,
	sourceExerciseId: null,
	sourceVersion: null,
	content: content({ name: key, ...over }),
});

const draftOf = (...exercises: DraftExercise[]) => ({ ...emptyDraft(), exercises });

let keys = 0;
const newKeyFor = (_: unknown) => `k${++keys}`;

describe("training plan draft", () => {
	it("keeps exercises in training order: initial, then main, then final, each in the order added", () => {
		const draft = draftOf(
			ex("final", { part: "FINAL" }),
			ex("main1"),
			ex("initial", { part: "INITIAL" }),
			ex("main2"),
		);
		expect(inOrder(draft.exercises).map((e) => e.key)).toEqual([
			"initial",
			"main1",
			"main2",
			"final",
		]);
	});

	it("adds up what each exercise takes, running through the plan", () => {
		const draft = draftOf(
			ex("a", { part: "INITIAL", durationMinutes: 5, repetitions: 2 }),
			ex("b", { durationMinutes: 15, repetitions: 3 }),
			ex("c", { part: "FINAL", durationMinutes: 4, repetitions: null }),
		);
		expect(volumes(draft)).toEqual([
			{ key: "a", minutes: 10, cumulative: 10 },
			{ key: "b", minutes: 45, cumulative: 55 },
			{ key: "c", minutes: 4, cumulative: 59 },
		]);
		expect(partMinutes(draft, "MAIN")).toBe(45);
		expect(totalMinutes(draft)).toBe(59);
	});

	it("compares the plan with the length of the training", () => {
		const draft = draftOf(ex("a", { durationMinutes: 20, repetitions: 3 }));
		expect(fitAgainst(draft, 90)).toEqual({ planned: 60, session: 90, remaining: 30, over: false });
		expect(fitAgainst(draft, 45)).toMatchObject({ remaining: -15, over: true });
	});

	it("moves an exercise only among the exercises of its own part", () => {
		const draft = draftOf(ex("m1"), ex("i1", { part: "INITIAL" }), ex("m2"), ex("m3"));
		const down = moveExercise(draft, "m1", 1);
		expect(inOrder(down.exercises).map((e) => e.key)).toEqual(["i1", "m2", "m1", "m3"]);
		expect(moveExercise(draft, "m1", -1)).toBe(draft);
		expect(moveExercise(draft, "m3", 1)).toBe(draft);
		expect(moveExercise(draft, "missing", 1)).toBe(draft);
	});

	it("adds, replaces and removes an exercise", () => {
		let draft = addExercise(emptyDraft(), ex("a"));
		draft = replaceExercise(draft, { ...ex("a"), content: content({ name: "Novo" }) });
		expect(draft.exercises[0]?.content.name).toBe("Novo");
		expect(removeExercise(draft, "a").exercises).toEqual([]);
	});

	it("sends the plan with the picture's address left out and blanks as null", () => {
		const draft = {
			...emptyDraft(),
			objectives: " Pressão ",
			material: "  ",
			exercises: [ex("a", { diagramDocumentId: "d1", diagramUrl: "https://s3/d1" })],
		};
		const input = toSaveInput(draft, 3);
		expect(input).toMatchObject({
			version: 3,
			objectives: "Pressão",
			material: null,
			observations: null,
		});
		expect(input.exercises[0]?.content).not.toHaveProperty("diagramUrl");
		expect(input.exercises[0]?.content.diagramDocumentId).toBe("d1");
	});

	it("starts a template from its parts but leaves the notes for after the training", () => {
		const draft = draftFromTemplate({
			objectives: "Pressão",
			material: "Cones",
			exercises: [{ sourceExerciseId: "e1", sourceVersion: 2, content: content() }],
		});
		expect(draft).toMatchObject({ objectives: "Pressão", material: "Cones", observations: "" });
		expect(draft.exercises[0]).toMatchObject({ sourceExerciseId: "e1", sourceVersion: 2 });
		expect(toTemplateInput(draft, "  Treino de pressão ").name).toBe("Treino de pressão");
	});

	it("tells an edited plan from the saved one", () => {
		const plan: UtPlan = {
			exists: true,
			version: 0,
			objectives: "A",
			material: null,
			observations: null,
			exercises: [{ sourceExerciseId: null, sourceVersion: null, content: content() }],
			updatedByName: null,
			updatedAt: null,
		};
		const saved = draftFromPlan(plan);
		expect(isDirty(saved, draftFromPlan(plan))).toBe(false);
		expect(isDirty({ ...saved, objectives: "B", goals: [] }, saved)).toBe(true);
	});

	it("turns objectives written as text into the first goal", () => {
		const draft = draftFromPlan({
			exists: true,
			version: 1,
			objectives: "Pressão pós-perda",
			material: null,
			observations: null,
			exercises: [],
			updatedByName: null,
			updatedAt: null,
		});
		expect(draft.goals).toEqual([{ text: "Pressão pós-perda", principle: null }]);
		expect(toSaveInput(draft, 1).objectives).toBe("Pressão pós-perda");
	});

	it("saves no objectives once every goal is removed, so the old text does not come back", () => {
		const draft = draftFromPlan({
			exists: true,
			version: 1,
			objectives: "Pressão pós-perda",
			material: null,
			observations: null,
			exercises: [],
			updatedByName: null,
			updatedAt: null,
		});
		// What the page does when the goals change.
		const input = toSaveInput({ ...draft, goals: [], objectives: "" }, 1);
		expect([input.objectives, input.goals]).toEqual([null, []]);
	});

	it("multiplies effort by minutes once both are there", () => {
		expect(plannedLoad("6", "90")).toBe(540);
		expect(plannedLoad("", "90")).toBeNull();
	});

	it("ticks an exercise as not done, and back", () => {
		const exercise = { key: "k", sourceExerciseId: null, sourceVersion: null, content: content() };
		const draft = { ...emptyDraft(), exercises: [exercise] };
		const ticked = toggleNotDone(draft, "k");
		expect(ticked.exercises[0]?.notDone).toBe(true);
		expect(toggleNotDone(ticked, "k").exercises[0]?.notDone).toBe(false);
	});

	it("copies a library exercise, remembering which one and which version", () => {
		const copy = fromLibrary({ ...content({ name: "Rondo" }), id: "e1", currentVersion: 4 });
		expect(copy).toMatchObject({ sourceExerciseId: "e1", sourceVersion: 4 });
		expect(copy.content.name).toBe("Rondo");
		expect(copy.content).not.toHaveProperty("id");
		expect(copy.content).not.toHaveProperty("currentVersion");
	});

	it("needs, per item, the most any one exercise asks for, not the sum", () => {
		const withMaterials = (
			materials: { item: "CONES" | "BOLAS" | "COLETES"; quantity: number }[],
		) => ({
			key: newKeyFor(materials),
			sourceExerciseId: null,
			sourceVersion: null,
			content: { ...content(), materials },
		});
		const draft = {
			...emptyDraft(),
			exercises: [
				withMaterials([
					{ item: "CONES", quantity: 5 },
					{ item: "COLETES", quantity: 4 },
				]),
				withMaterials([
					{ item: "CONES", quantity: 5 },
					{ item: "BOLAS", quantity: 2 },
				]),
				withMaterials([{ item: "BOLAS", quantity: 6 }]),
				{ key: "old", sourceExerciseId: null, sourceVersion: null, content: content() },
			],
		};
		expect(planMaterials(draft)).toEqual([
			{ item: "BOLAS", quantity: 6 },
			{ item: "CONES", quantity: 5 },
			{ item: "COLETES", quantity: 4 },
		]);
	});

	it("a library exercise's copy keeps the material it needs", () => {
		const materials = [{ item: "CONES" as const, quantity: 5 }];
		const copy = fromLibrary({ ...content(), materials, id: "e1", currentVersion: 1 });
		expect(copy.content.materials).toEqual(materials);
	});
});
