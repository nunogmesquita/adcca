import { describe, expect, it } from "vitest";
import { type ExerciseContent, NO_DETAILS } from "@/api/coachLibrary";
import type { UtPlan } from "@/api/coachPlans";
import {
	addExercise,
	canMove,
	type DraftExercise,
	draftFromBase,
	draftFromPlan,
	dropInPart,
	dropOnExercise,
	emptyDraft,
	fitAgainst,
	fromLibrary,
	inOrder,
	isDirty,
	laneExercises,
	laneMinutes,
	laneOf,
	moveExercise,
	partMinutes,
	placeExercise,
	planMaterials,
	removeExercise,
	replaceExercise,
	toggleNotDone,
	toSaveInput,
	toTemplateInput,
	totalMinutes,
	transitionMinutes,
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
	durationSeconds: 600,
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
			ex("a", { part: "INITIAL", durationSeconds: 300, repetitions: 2 }),
			ex("b", { durationSeconds: 900, repetitions: 3 }),
			ex("c", { part: "FINAL", durationSeconds: 240, repetitions: null }),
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
		const draft = draftOf(ex("a", { durationSeconds: 1200, repetitions: 3 }));
		expect(fitAgainst(draft, 90)).toEqual({
			planned: 60,
			transitions: 0,
			session: 90,
			remaining: 30,
			over: false,
		});
		expect(fitAgainst(draft, 45)).toMatchObject({ remaining: -15, over: true });
	});

	it("adds 2 min between exercises: 1 to explain, 1 for water", () => {
		const draft = draftOf(
			ex("a", { durationSeconds: 600, repetitions: 1 }),
			ex("b", { durationSeconds: 600, repetitions: 1 }),
			ex("c", { durationSeconds: 600, repetitions: 1 }),
		);
		expect(transitionMinutes(draft)).toBe(4);
		expect(fitAgainst(draft, 60)).toMatchObject({ planned: 34, transitions: 4, remaining: 26 });
		expect(transitionMinutes(draftOf())).toBe(0);
	});

	it("moves an exercise within its part, and on into the part before or after", () => {
		const draft = draftOf(ex("m1"), ex("i1", { part: "INITIAL" }), ex("m2"), ex("m3"));
		const order = (d: typeof draft) =>
			inOrder(d.exercises).map((e) => `${e.key}:${e.content.part}`);
		expect(order(moveExercise(draft, "m1", 1))).toEqual([
			"i1:INITIAL",
			"m2:MAIN",
			"m1:MAIN",
			"m3:MAIN",
		]);
		expect(order(moveExercise(draft, "m1", -1))).toEqual([
			"i1:INITIAL",
			"m1:INITIAL",
			"m2:MAIN",
			"m3:MAIN",
		]);
		expect(order(moveExercise(draft, "m3", 1))).toEqual([
			"i1:INITIAL",
			"m1:MAIN",
			"m2:MAIN",
			"m3:FINAL",
		]);
		expect(moveExercise(draft, "i1", -1)).toBe(draft);
		expect(canMove(draft, "i1", -1)).toBe(false);
		expect(canMove(draft, "m3", 1)).toBe(true);
		expect(moveExercise(draft, "missing", 1)).toBe(draft);
	});

	it("drops an exercise onto another, or at the end of a part", () => {
		const draft = draftOf(ex("i1", { part: "INITIAL" }), ex("m1"), ex("m2"), ex("m3"));
		const keys = (d: typeof draft) => inOrder(d.exercises).map((e) => e.key);
		expect(keys(dropOnExercise(draft, "m1", "m3"))).toEqual(["i1", "m2", "m3", "m1"]);
		expect(keys(dropOnExercise(draft, "m3", "m1"))).toEqual(["i1", "m3", "m1", "m2"]);
		const up = dropOnExercise(draft, "m2", "i1");
		expect(keys(up)).toEqual(["m2", "i1", "m1", "m3"]);
		expect(up.exercises.find((e) => e.key === "m2")?.content.part).toBe("INITIAL");
		const toFinal = dropInPart(draft, "i1", "FINAL", "field");
		expect(inOrder(toFinal.exercises).map((e) => `${e.key}:${e.content.part}`)).toEqual([
			"m1:MAIN",
			"m2:MAIN",
			"m3:MAIN",
			"i1:FINAL",
		]);
		expect(dropOnExercise(draft, "m1", "m1")).toBe(draft);
	});

	it("keeps the goalkeepers' exercises in their own lane", () => {
		const gk = (key: string, over: Partial<ExerciseContent> = {}) =>
			ex(key, { ...over, details: { ...NO_DETAILS, goalkeeper: true } });
		const draft = draftOf(
			ex("f1", { durationSeconds: 600, repetitions: 1 }),
			gk("g1", { durationSeconds: 900, repetitions: 1 }),
			ex("f2", { durationSeconds: 600, repetitions: 1 }),
			ex("f3", { part: "FINAL", durationSeconds: 300, repetitions: 1 }),
		);
		expect(laneOf(draft.exercises[1] as DraftExercise)).toBe("goalkeeper");
		expect(inOrder(draft.exercises).map((e) => e.key)).toEqual(["f1", "f2", "g1", "f3"]);
		// The lanes run side by side: a part is as long as its longer lane.
		expect(laneMinutes(draft, "MAIN", "field")).toBe(20);
		expect(laneMinutes(draft, "MAIN", "goalkeeper")).toBe(15);
		expect(partMinutes(draft, "MAIN")).toBe(20);
		expect(totalMinutes(draft)).toBe(25);
		// The time between exercises follows the field players: 3 of them, 2 gaps.
		expect(transitionMinutes(draft)).toBe(4);
		// The goalkeepers' clock starts with the part, like the field players'.
		const rows = new Map(volumes(draft).map((r) => [r.key, r.cumulative]));
		expect(rows.get("g1")).toBe(15);
		expect(rows.get("f3")).toBe(25);
		// Moving and dropping never cross lanes.
		expect(
			laneOf(moveExercise(draft, "g1", -1).exercises.find((e) => e.key === "g1") as DraftExercise),
		).toBe("goalkeeper");
		expect(moveExercise(draft, "g1", -1).exercises.find((e) => e.key === "g1")?.content.part).toBe(
			"INITIAL",
		);
		expect(dropOnExercise(draft, "g1", "f1")).toBe(draft);
		expect(dropInPart(draft, "g1", "FINAL", "field")).toBe(draft);
		expect(
			dropInPart(draft, "g1", "FINAL", "goalkeeper").exercises.find((e) => e.key === "g1")?.content
				.part,
		).toBe("FINAL");
		expect(canMove(draft, "f1", -1)).toBe(true);
	});

	it("puts every exercise in one list per part when the goalkeepers are not split off", () => {
		const gk = (key: string, over: Partial<ExerciseContent> = {}) =>
			ex(key, { ...over, details: { ...NO_DETAILS, goalkeeper: true } });
		const draft = {
			...draftOf(
				ex("f1", { durationSeconds: 600, repetitions: 1 }),
				gk("g1", { durationSeconds: 900, repetitions: 1 }),
				ex("f2", { durationSeconds: 600, repetitions: 1 }),
			),
			splitGoalkeepers: false,
		};
		// Nothing is lost: the goalkeeper's exercise sits among the others, in the order kept.
		expect(laneExercises(draft.exercises, "MAIN", "field", false).map((e) => e.key)).toEqual([
			"f1",
			"g1",
			"f2",
		]);
		expect(laneExercises(draft.exercises, "MAIN", "goalkeeper", false)).toEqual([]);
		expect(partMinutes(draft, "MAIN")).toBe(35);
		expect(transitionMinutes(draft)).toBe(4);
		expect(dropOnExercise(draft, "g1", "f1").exercises.map((e) => e.key)).toEqual([
			"g1",
			"f1",
			"f2",
		]);
		expect(toSaveInput(draft, null).splitGoalkeepers).toBe(false);
		// Turned back on, the goalkeeper's exercise goes back to its lane.
		expect(laneMinutes({ ...draft, splitGoalkeepers: true }, "MAIN", "goalkeeper")).toBe(15);
	});

	it("places an exercise at a spot in any part", () => {
		const draft = draftOf(ex("i1", { part: "INITIAL" }), ex("m1"), ex("m2"));
		const placed = placeExercise(draft, "m2", "INITIAL", 0);
		expect(inOrder(placed.exercises).map((e) => e.key)).toEqual(["m2", "i1", "m1"]);
		expect(placed.exercises.find((e) => e.key === "m2")?.content.part).toBe("INITIAL");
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

	it("starts from a template or another training, keeping what else this one says", () => {
		const now = { ...emptyDraft(), observations: "Coletes", splitGoalkeepers: false };
		const draft = draftFromBase(now, {
			objectives: "Pressão",
			material: "Cones",
			exercises: [{ sourceExerciseId: "e1", sourceVersion: 2, content: content() }],
		});
		expect(draft).toMatchObject({
			objectives: "Pressão",
			material: "Cones",
			observations: "Coletes",
			splitGoalkeepers: false,
		});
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
