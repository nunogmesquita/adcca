import type {
	ExerciseContent,
	ExerciseInput,
	ExerciseMaterial,
	MaterialItem,
	UtPart,
} from "@/api/coachLibrary";
import { MATERIAL_ITEMS, UT_PARTS } from "@/api/coachLibrary";
import type {
	PlanExercise,
	PlanExerciseInput,
	SavePlanInput,
	SaveTemplateInput,
	UtGoal,
	UtPlan,
	UtReview,
} from "@/api/coachPlans";
import { exerciseVolume } from "../library/exerciseForm";

/** An exercise in the plan being edited; the key tells two identical copies apart on screen. */
export interface DraftExercise {
	key: string;
	sourceExerciseId: string | null;
	sourceVersion: number | null;
	content: ExerciseContent;
	notDone?: boolean;
}

export interface PlanDraft {
	objectives: string;
	material: string;
	observations: string;
	exercises: DraftExercise[];
	goals: UtGoal[];
	physicalEmphasis: string;
	actualMinutes: string;
	review: UtReview;
	/** Futsal: the goalkeepers' exercises run in their own lane beside the field players'. */
	splitGoalkeepers: boolean;
}

const NO_FORM = {
	goals: [],
	physicalEmphasis: "",
	actualMinutes: "",
	review: {},
	splitGoalkeepers: true,
} satisfies Partial<PlanDraft>;

const number = (value: number | null | undefined) => value?.toString() ?? "";
const numberOrNull = (value: string) => (value.trim() === "" ? null : Number(value));

/** Objectives written before they linked to princípios become the first of the session's goals. */
function goalsFrom(goals: UtGoal[] | undefined, objectives: string | null): UtGoal[] {
	if (goals?.length) return goals;
	return objectives ? [{ text: objectives, principle: null }] : [];
}

let counter = 0;
export function newKey(): string {
	counter += 1;
	return `ex-${Date.now().toString(36)}-${counter}`;
}

export function emptyDraft(): PlanDraft {
	return { objectives: "", material: "", observations: "", exercises: [], ...NO_FORM };
}

export function draftExercise(exercise: PlanExercise): DraftExercise {
	return { key: newKey(), ...exercise };
}

export function draftFromPlan(plan: UtPlan): PlanDraft {
	return {
		objectives: plan.objectives ?? "",
		material: plan.material ?? "",
		observations: plan.observations ?? "",
		exercises: plan.exercises.map(draftExercise),
		goals: goalsFrom(plan.goals, plan.objectives),
		physicalEmphasis: plan.physicalEmphasis ?? "",
		actualMinutes: number(plan.actualMinutes),
		review: plan.review ?? {},
		splitGoalkeepers: plan.splitGoalkeepers ?? true,
	};
}

/** A template gives the objectives, the material and the exercises; the notes stay for after the training. */
export function draftFromTemplate(template: {
	objectives: string | null;
	material: string | null;
	exercises: PlanExercise[];
}): PlanDraft {
	return {
		objectives: template.objectives ?? "",
		material: template.material ?? "",
		observations: "",
		exercises: template.exercises.map(draftExercise),
		...NO_FORM,
		goals: goalsFrom(undefined, template.objectives),
	};
}

const orNull = (value: string) => value.trim() || null;

/** What the server stores for an exercise: the content without the picture's temporary address. */
export function toInput(content: ExerciseContent): ExerciseInput {
	const { diagramUrl: _ignored, ...input } = content;
	return input;
}

/**
 * The two groups a futsal training runs side by side: the field players and the goalkeepers. An
 * exercise's lane is whether it is a goalkeeper's exercise; other sports only have the field one,
 * and so does a plan that does not split the goalkeepers off ([split] off): one list per part.
 */
export const LANES = ["field", "goalkeeper"] as const;
export type Lane = (typeof LANES)[number];

export function laneOf(exercise: Pick<DraftExercise, "content">, split = true): Lane {
	return split && exercise.content.details?.goalkeeper ? "goalkeeper" : "field";
}

/** The exercises of one part and lane, in their order. */
export function laneExercises(
	exercises: readonly DraftExercise[],
	part: UtPart,
	lane: Lane,
	split = true,
): DraftExercise[] {
	return exercises.filter((e) => e.content.part === part && laneOf(e, split) === lane);
}

/**
 * The exercises in training order: part by part, and in each part the field players' exercises and
 * then the goalkeepers'.
 */
export function inOrder(exercises: readonly DraftExercise[], split = true): DraftExercise[] {
	return UT_PARTS.flatMap((part) =>
		LANES.flatMap((lane) => laneExercises(exercises, part, lane, split)),
	);
}

function exerciseInputs(draft: PlanDraft): PlanExerciseInput[] {
	return inOrder(draft.exercises, draft.splitGoalkeepers).map((e) => ({
		sourceExerciseId: e.sourceExerciseId,
		sourceVersion: e.sourceVersion,
		content: toInput(e.content),
		notDone: e.notDone ?? false,
	}));
}

/**
 * What the training needs, from its exercises: per item, the most any one exercise asks for, since
 * the same 5 cones serve one exercise after another. In the club's list order.
 */
export function planMaterials(draft: Pick<PlanDraft, "exercises">): ExerciseMaterial[] {
	const most = new Map<MaterialItem, number>();
	for (const exercise of draft.exercises) {
		for (const { item, quantity } of exercise.content.materials ?? []) {
			most.set(item, Math.max(most.get(item) ?? 0, quantity));
		}
	}
	return MATERIAL_ITEMS.filter((item) => most.has(item)).map((item) => ({
		item,
		quantity: most.get(item) as number,
	}));
}

/** The objectives as plain text: the goals when the team links them, else what was typed. */
export function planObjectives(draft: PlanDraft): string | null {
	const goals = draft.goals.map((g) => g.text.trim()).filter(Boolean);
	return goals.length > 0 ? goals.join("\n") : orNull(draft.objectives);
}

export function toSaveInput(draft: PlanDraft, version: number | null): SavePlanInput {
	return {
		version,
		objectives: planObjectives(draft),
		material: orNull(draft.material),
		observations: orNull(draft.observations),
		exercises: exerciseInputs(draft),
		goals: draft.goals.filter((g) => g.text.trim()),
		physicalEmphasis: orNull(draft.physicalEmphasis),
		actualMinutes: numberOrNull(draft.actualMinutes),
		review: draft.review,
		splitGoalkeepers: draft.splitGoalkeepers,
	};
}

export function toTemplateInput(draft: PlanDraft, name: string): SaveTemplateInput {
	return {
		name: name.trim(),
		objectives: planObjectives(draft),
		material: orNull(draft.material),
		exercises: exerciseInputs(draft),
	};
}

/** Whether what is on screen differs from what was saved. */
export function isDirty(draft: PlanDraft, saved: PlanDraft): boolean {
	return JSON.stringify(toSaveInput(draft, null)) !== JSON.stringify(toSaveInput(saved, null));
}

export function addExercise(draft: PlanDraft, exercise: DraftExercise): PlanDraft {
	return { ...draft, exercises: [...draft.exercises, exercise] };
}

export function replaceExercise(draft: PlanDraft, exercise: DraftExercise): PlanDraft {
	return {
		...draft,
		exercises: draft.exercises.map((e) => (e.key === exercise.key ? exercise : e)),
	};
}

/** Marks an exercise as planned but not done, or back. */
export function toggleNotDone(draft: PlanDraft, key: string): PlanDraft {
	return {
		...draft,
		exercises: draft.exercises.map((e) => (e.key === key ? { ...e, notDone: !e.notDone } : e)),
	};
}

export function removeExercise(draft: PlanDraft, key: string): PlanDraft {
	return { ...draft, exercises: draft.exercises.filter((e) => e.key !== key) };
}

/**
 * Puts an exercise in a part of the training at a place among that part's exercises of its own lane
 * (0 is first), taking it out of where it was. The exercises come back in training order.
 */
export function placeExercise(
	draft: PlanDraft,
	key: string,
	part: UtPart,
	index: number,
): PlanDraft {
	const moved = draft.exercises.find((e) => e.key === key);
	if (!moved) return draft;
	const split = draft.splitGoalkeepers;
	const lane = laneOf(moved, split);
	const rest = inOrder(draft.exercises, split).filter((e) => e.key !== key);
	const peers = laneExercises(rest, part, lane, split);
	const at = Math.max(0, Math.min(index, peers.length));
	peers.splice(at, 0, { ...moved, content: { ...moved.content, part } });
	return {
		...draft,
		exercises: UT_PARTS.flatMap((p) =>
			LANES.flatMap((l) => (p === part && l === lane ? peers : laneExercises(rest, p, l, split))),
		),
	};
}

/**
 * Moves an exercise one place earlier or later in its lane. Past the first or the last of its part
 * it goes on to the end of the part before or the start of the part after, in the same lane.
 */
export function moveExercise(draft: PlanDraft, key: string, direction: -1 | 1): PlanDraft {
	const moved = draft.exercises.find((e) => e.key === key);
	if (!moved) return draft;
	const { part } = moved.content;
	const split = draft.splitGoalkeepers;
	const lane = laneOf(moved, split);
	const peers = laneExercises(draft.exercises, part, lane, split);
	const to = peers.findIndex((e) => e.key === key) + direction;
	if (to >= 0 && to < peers.length) return placeExercise(draft, key, part, to);
	const next = UT_PARTS[UT_PARTS.indexOf(part) + direction];
	if (!next) return draft;
	const nextCount = laneExercises(draft.exercises, next, lane, split).length;
	return placeExercise(draft, key, next, direction < 0 ? nextCount : 0);
}

/**
 * Drops an exercise onto another of the same lane: it takes that one's place, landing after it when
 * it came from further up and before it when it came from further down. Never into the other lane.
 */
export function dropOnExercise(draft: PlanDraft, key: string, targetKey: string): PlanDraft {
	if (key === targetKey) return draft;
	const split = draft.splitGoalkeepers;
	const order = inOrder(draft.exercises, split);
	const moved = order.find((e) => e.key === key);
	const target = order.find((e) => e.key === targetKey);
	if (!moved || !target || laneOf(moved, split) !== laneOf(target, split)) return draft;
	const { part } = target.content;
	const lane = laneOf(target, split);
	const peers = laneExercises(order, part, lane, split).filter((e) => e.key !== key);
	const at = peers.findIndex((e) => e.key === targetKey);
	const after = order.indexOf(moved) < order.indexOf(target);
	return placeExercise(draft, key, part, after ? at + 1 : at);
}

/** Drops an exercise at the end of a part's lane; never into the other lane. */
export function dropInPart(draft: PlanDraft, key: string, part: UtPart, lane: Lane): PlanDraft {
	const moved = draft.exercises.find((e) => e.key === key);
	const split = draft.splitGoalkeepers;
	if (!moved || laneOf(moved, split) !== lane) return draft;
	const count = laneExercises(draft.exercises, part, lane, split).filter(
		(e) => e.key !== key,
	).length;
	return placeExercise(draft, key, part, count);
}

/** Whether an exercise can move one place earlier (-1) or later (1) in its lane. */
export function canMove(draft: PlanDraft, key: string, direction: -1 | 1): boolean {
	return moveExercise(draft, key, direction) !== draft;
}

export interface VolumeRow {
	key: string;
	/** Minutes this exercise takes: one go times the number of goes. */
	minutes: number;
	/** Minutes of the training when this exercise ends: the parts before it, then its lane. */
	cumulative: number;
}

const sumVolume = (exercises: readonly DraftExercise[]) =>
	exercises.reduce((sum, e) => sum + exerciseVolume(e.content), 0);

/** Minutes of one lane of one part. */
export function laneMinutes(draft: PlanDraft, part: UtPart, lane: Lane): number {
	return sumVolume(laneExercises(draft.exercises, part, lane, draft.splitGoalkeepers));
}

/** Minutes of a part: its two lanes run at the same time, so the longer one. */
export function partMinutes(draft: PlanDraft, part: UtPart): number {
	return Math.max(...LANES.map((lane) => laneMinutes(draft, part, lane)));
}

/** Minutes per exercise, and when it ends: each lane runs from the start of its part. */
export function volumes(draft: PlanDraft): VolumeRow[] {
	let partStart = 0;
	return UT_PARTS.flatMap((part) => {
		const rows = LANES.flatMap((lane) => {
			let running = partStart;
			return laneExercises(draft.exercises, part, lane, draft.splitGoalkeepers).map((e) => {
				const minutes = exerciseVolume(e.content);
				running += minutes;
				return { key: e.key, minutes, cumulative: running };
			});
		});
		partStart += partMinutes(draft, part);
		return rows;
	});
}

/** The exercises' time, each part as long as its longer lane. */
export function totalMinutes(draft: PlanDraft): number {
	return UT_PARTS.reduce((sum, part) => sum + partMinutes(draft, part), 0);
}

export interface FitAgainstSession {
	/** The exercises plus the minutes between them. */
	planned: number;
	/** Of the planned minutes, those between exercises. */
	transitions: number;
	session: number;
	/** Positive when the plan is shorter than the training, negative when it runs over. */
	remaining: number;
	over: boolean;
}

/** Between two exercises: 1 min to explain the next one and 1 min for water. */
export const TRANSITION_MINUTES = 2;

/**
 * The minutes spent between exercises, counted along the field players' lane (the goalkeepers' when
 * there are only goalkeepers' exercises): one transition fewer than there are exercises.
 */
export function transitionMinutes(draft: PlanDraft): number {
	const field = draft.exercises.filter((e) => laneOf(e, draft.splitGoalkeepers) === "field").length;
	const count = field > 0 ? field : draft.exercises.length;
	return Math.max(0, count - 1) * TRANSITION_MINUTES;
}

export function fitAgainst(draft: PlanDraft, sessionMinutes: number): FitAgainstSession {
	const transitions = transitionMinutes(draft);
	const planned = totalMinutes(draft) + transitions;
	return {
		planned,
		transitions,
		session: sessionMinutes,
		remaining: sessionMinutes - planned,
		over: planned > sessionMinutes,
	};
}

/** Turns a library exercise into a copy for the plan, remembering where it came from. */
export function fromLibrary(
	exercise: ExerciseContent & { id: string; currentVersion: number },
): DraftExercise {
	const { id, currentVersion, ...content } = exercise;
	return {
		key: newKey(),
		sourceExerciseId: id,
		sourceVersion: currentVersion,
		content: toContent(content as ExerciseContent),
	};
}

function toContent(source: ExerciseContent): ExerciseContent {
	return {
		name: source.name,
		part: source.part,
		form: source.form,
		space: source.space,
		players: source.players,
		playersMax: source.playersMax,
		constraints: source.constraints,
		objectives: source.objectives,
		description: source.description,
		feedback: source.feedback,
		durationSeconds: source.durationSeconds,
		repetitions: source.repetitions,
		restSeconds: source.restSeconds,
		diagramDocumentId: source.diagramDocumentId,
		diagramUrl: source.diagramUrl,
		details: source.details,
		materials: source.materials ?? [],
		drawing: source.drawing ?? null,
	};
}
