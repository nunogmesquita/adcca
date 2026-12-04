import type { ExerciseContent, ExerciseInput, UtPart } from "@/api/coachLibrary";
import { UT_PARTS } from "@/api/coachLibrary";
import type {
	PlanExercise,
	PlanExerciseInput,
	SavePlanInput,
	SaveTemplateInput,
	UtGoal,
	UtPlan,
	UtPrevention,
	UtReview,
} from "@/api/coachPlans";
import { exerciseVolume } from "../library/exerciseForm";
import { largestSide } from "../library/exerciseNumbers";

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
	plannedRpe: string;
	plannedMinutes: string;
	physicalEmphasis: string;
	actualMinutes: string;
	prevention: UtPrevention;
	review: UtReview;
}

const NO_FORM = {
	goals: [],
	plannedRpe: "",
	plannedMinutes: "",
	physicalEmphasis: "",
	actualMinutes: "",
	prevention: {},
	review: {},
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
		plannedRpe: number(plan.plannedRpe),
		plannedMinutes: number(plan.plannedMinutes),
		physicalEmphasis: plan.physicalEmphasis ?? "",
		actualMinutes: number(plan.actualMinutes),
		prevention: plan.prevention ?? {},
		review: plan.review ?? {},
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

/** The exercises in training order: all of the first part, then the second, then the last. */
export function inOrder(exercises: readonly DraftExercise[]): DraftExercise[] {
	return UT_PARTS.flatMap((part) => exercises.filter((e) => e.content.part === part));
}

function exerciseInputs(draft: PlanDraft): PlanExerciseInput[] {
	return inOrder(draft.exercises).map((e) => ({
		sourceExerciseId: e.sourceExerciseId,
		sourceVersion: e.sourceVersion,
		content: toInput(e.content),
		notDone: e.notDone ?? false,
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
		plannedRpe: numberOrNull(draft.plannedRpe),
		plannedMinutes: numberOrNull(draft.plannedMinutes),
		physicalEmphasis: orNull(draft.physicalEmphasis),
		actualMinutes: numberOrNull(draft.actualMinutes),
		prevention: draft.prevention,
		review: draft.review,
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

/** Moves an exercise one place earlier or later among the exercises of its own part. */
export function moveExercise(draft: PlanDraft, key: string, direction: -1 | 1): PlanDraft {
	const moved = draft.exercises.find((e) => e.key === key);
	if (!moved) return draft;
	const peers = draft.exercises.filter((e) => e.content.part === moved.content.part);
	const from = peers.findIndex((e) => e.key === key);
	const to = from + direction;
	if (to < 0 || to >= peers.length) return draft;
	const reordered = [...peers];
	reordered.splice(from, 1);
	reordered.splice(to, 0, moved);
	let next = 0;
	return {
		...draft,
		exercises: draft.exercises.map((e) =>
			e.content.part === moved.content.part ? (reordered[next++] as DraftExercise) : e,
		),
	};
}

export interface VolumeRow {
	key: string;
	/** Minutes this exercise takes: one go times the number of goes. */
	minutes: number;
	/** Minutes of the plan up to and including this exercise. */
	cumulative: number;
}

/** Minutes per exercise, running through the plan in training order. */
export function volumes(draft: PlanDraft): VolumeRow[] {
	let running = 0;
	return inOrder(draft.exercises).map((e) => {
		const minutes = exerciseVolume(e.content);
		running += minutes;
		return { key: e.key, minutes, cumulative: running };
	});
}

export function partMinutes(draft: PlanDraft, part: UtPart): number {
	return draft.exercises
		.filter((e) => e.content.part === part)
		.reduce((sum, e) => sum + exerciseVolume(e.content), 0);
}

export function totalMinutes(draft: PlanDraft): number {
	return draft.exercises.reduce((sum, e) => sum + exerciseVolume(e.content), 0);
}

export interface FitAgainstSession {
	planned: number;
	session: number;
	/** Positive when the plan is shorter than the training, negative when it runs over. */
	remaining: number;
	over: boolean;
}

export function fitAgainst(draft: PlanDraft, sessionMinutes: number): FitAgainstSession {
	const planned = totalMinutes(draft);
	return {
		planned,
		session: sessionMinutes,
		remaining: sessionMinutes - planned,
		over: planned > sessionMinutes,
	};
}

/** Effort times minutes, once both are filled in. */
export function plannedLoad(rpe: string, minutes: string): number | null {
	if (rpe.trim() === "" || minutes.trim() === "") return null;
	return Number(rpe) * Number(minutes);
}

const ISOLATED_SHARE = 0.25;
const MAX_ACTIVE_SIDE = 5;

export interface PlanWarnings {
	/** Isolated technique goes over a quarter of the session. */
	isolatedOver: boolean;
	/** Exercises with more than five a side in one active area. */
	crowded: string[];
}

export function planWarnings(draft: PlanDraft, limitIsolated: boolean): PlanWarnings {
	const total = totalMinutes(draft);
	const isolated = draft.exercises
		.filter((e) => e.content.details?.taskType === "ISOLATED")
		.reduce((sum, e) => sum + exerciseVolume(e.content), 0);
	return {
		isolatedOver: limitIsolated && total > 0 && isolated / total > ISOLATED_SHARE,
		crowded: draft.exercises
			.filter((e) => largestSide(e.content.details?.numericalRelation ?? "") > MAX_ACTIVE_SIDE)
			.map((e) => e.content.name),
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
		durationMinutes: source.durationMinutes,
		repetitions: source.repetitions,
		restSeconds: source.restSeconds,
		diagramDocumentId: source.diagramDocumentId,
		diagramUrl: source.diagramUrl,
		details: source.details,
	};
}
