import {
	type ExerciseContent,
	type ExerciseDetails,
	type ExerciseInput,
	type MaterialItem,
	NO_DETAILS,
	type UtPart,
} from "@/api/coachLibrary";
import type { DiagramFrame } from "@/api/coachMoves";
import { durationText, parseDuration } from "@/utils/duration";

/**
 * An exercise as typed into the form: numbers stay text until they are sent. What no field edits any
 * more (the form and the older tags in details) goes back as it came.
 */
export interface ExerciseForm {
	name: string;
	part: UtPart;
	form: string;
	space: string;
	players: string;
	playersMax: string;
	constraints: string;
	objectives: string;
	description: string;
	feedback: string;
	/** Minutes ("4") or minutes and seconds ("0:30"). */
	duration: string;
	repetitions: string;
	restSeconds: string;
	diagramDocumentId: string | null;
	diagramUrl: string | null;
	/** The diagram as drawn in the app, when it was. */
	drawing: DiagramFrame | null;
	details: ExerciseDetails;
	/** The quantity stays text while it is typed. */
	materials: { item: MaterialItem; quantity: string }[];
}

export function emptyExerciseForm(part: UtPart = "MAIN"): ExerciseForm {
	return {
		name: "",
		part,
		form: "",
		space: "",
		players: "",
		playersMax: "",
		constraints: "",
		objectives: "",
		description: "",
		feedback: "",
		duration: "",
		repetitions: "",
		restSeconds: "",
		diagramDocumentId: null,
		diagramUrl: null,
		drawing: null,
		details: NO_DETAILS,
		materials: [],
	};
}

const text = (value: string | null | undefined) => value ?? "";
const num = (value: number | null | undefined) => (value == null ? "" : String(value));

export function toExerciseForm(content: ExerciseContent): ExerciseForm {
	const details = { ...NO_DETAILS, ...content.details };
	return {
		name: content.name,
		part: content.part,
		form: text(content.form),
		space: text(content.space),
		players: num(content.players),
		playersMax: num(content.playersMax),
		constraints: text(content.constraints),
		objectives: text(content.objectives),
		description: text(content.description),
		feedback: text(content.feedback),
		duration: durationText(content.durationSeconds),
		repetitions: num(content.repetitions),
		restSeconds: num(content.restSeconds),
		diagramDocumentId: content.diagramDocumentId,
		diagramUrl: content.diagramUrl,
		drawing: content.drawing ?? null,
		details,
		materials: (content.materials ?? []).map((m) => ({
			item: m.item,
			quantity: String(m.quantity),
		})),
	};
}

const orNull = (value: string) => value.trim() || null;
const intOrNull = (value: string) => (value.trim() === "" ? null : Number(value));

export function toExerciseInput(form: ExerciseForm): ExerciseInput {
	return {
		name: form.name.trim(),
		part: form.part,
		form: orNull(form.form),
		space: orNull(form.space),
		players: intOrNull(form.players),
		playersMax: form.playersMax.trim() === form.players.trim() ? null : intOrNull(form.playersMax),
		constraints: orNull(form.constraints),
		objectives: orNull(form.objectives),
		description: orNull(form.description),
		feedback: orNull(form.feedback),
		durationSeconds: parseDuration(form.duration),
		repetitions: intOrNull(form.repetitions),
		restSeconds: intOrNull(form.restSeconds),
		diagramDocumentId: form.diagramDocumentId,
		drawing: form.drawing,
		details: form.details,
		materials: form.materials.map((m) => ({ item: m.item, quantity: Number(m.quantity) })),
	};
}

/** Whether two names read the same, whatever the capitals and spaces. */
export function sameName(a: string, b: string): boolean {
	const plain = (name: string) => name.trim().replace(/\s+/g, " ").toLocaleLowerCase("pt");
	return plain(a) === plain(b);
}

/** The exercise as the library keeps it: the part of the training and the load belong to a training. */
export function toTemplate(input: ExerciseInput): ExerciseInput {
	return { ...input, part: "MAIN", durationSeconds: null, repetitions: null, restSeconds: null };
}

/** The same exercise content once trimmed and typed, so a change is a real one. */
export function sameExercise(a: ExerciseInput, b: ExerciseInput): boolean {
	return JSON.stringify(a) === JSON.stringify(b);
}

const LIMITS = {
	players: [0, 40],
	playersMax: [0, 40],
	repetitions: [1, 99],
	restSeconds: [0, 3600],
} as const;

type NumericField = keyof typeof LIMITS;

/** Whole number inside the limits the server accepts, or empty. */
export function numberProblem(field: NumericField, value: string): boolean {
	if (value.trim() === "") return false;
	const n = Number(value);
	const [min, max] = LIMITS[field];
	return !Number.isInteger(n) || n < min || n > max;
}

/** The longest an exercise can last, as the server accepts it: 300 minutes. */
const MAX_DURATION_SECONDS = 300 * 60;

/** Minutes or minutes and seconds, up to 300 minutes, or empty. */
export function durationProblem(value: string): boolean {
	const seconds = parseDuration(value);
	return seconds != null && (Number.isNaN(seconds) || seconds > MAX_DURATION_SECONDS);
}

/** Every item listed needs how many, from 1 to 99. */
export function materialsProblem({ materials }: ExerciseForm): boolean {
	return materials.some((m) => {
		const n = Number(m.quantity);
		return m.quantity.trim() === "" || !Number.isInteger(n) || n < 1 || n > 99;
	});
}

/** The upper end of the players needs a lower one and cannot be under it. */
export function rangeProblem({ players, playersMax }: ExerciseForm): boolean {
	if (playersMax.trim() === "") return false;
	return players.trim() === "" || Number(playersMax) < Number(players);
}

/** The players as a coach reads them: "8", "8–10", or null when not said. */
export function playersText(players: number | null, playersMax?: number | null): string | null {
	if (players == null) return null;
	return playersMax == null ? String(players) : `${players}–${playersMax}`;
}

/** The first thing wrong with the form, as the field's name, or null when it can be saved. */
export function exerciseProblem(
	form: ExerciseForm,
): "name" | "description" | "materials" | "duration" | NumericField | null {
	if (form.name.trim() === "") return "name";
	if (durationProblem(form.duration)) return "duration";
	for (const field of Object.keys(LIMITS) as NumericField[]) {
		if (numberProblem(field, form[field])) return field;
	}
	if (rangeProblem(form)) return "playersMax";
	if (materialsProblem(form)) return "materials";
	if (form.description.trim() === "") return "description";
	return null;
}

/** Minutes an exercise takes, a part of a minute included: how long one go lasts times how many goes. */
export function exerciseVolume(
	content: Pick<ExerciseInput, "durationSeconds" | "repetitions">,
): number {
	return ((content.durationSeconds ?? 0) * (content.repetitions ?? 1)) / 60;
}
