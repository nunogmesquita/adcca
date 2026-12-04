import {
	type ExerciseContent,
	type ExerciseDetails,
	type ExerciseInput,
	NO_DETAILS,
	type UtPart,
} from "@/api/coachLibrary";

/** An exercise as typed into the form: numbers stay text until they are sent. */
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
	durationMinutes: string;
	repetitions: string;
	restSeconds: string;
	diagramDocumentId: string | null;
	diagramUrl: string | null;
	details: ExerciseDetails;
	numericalRelation: string;
	lengthMeters: string;
	widthMeters: string;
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
		durationMinutes: "",
		repetitions: "",
		restSeconds: "",
		diagramDocumentId: null,
		diagramUrl: null,
		details: NO_DETAILS,
		numericalRelation: "",
		lengthMeters: "",
		widthMeters: "",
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
		durationMinutes: num(content.durationMinutes),
		repetitions: num(content.repetitions),
		restSeconds: num(content.restSeconds),
		diagramDocumentId: content.diagramDocumentId,
		diagramUrl: content.diagramUrl,
		details,
		numericalRelation: text(details.numericalRelation),
		lengthMeters: num(details.lengthMeters),
		widthMeters: num(details.widthMeters),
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
		durationMinutes: intOrNull(form.durationMinutes),
		repetitions: intOrNull(form.repetitions),
		restSeconds: intOrNull(form.restSeconds),
		diagramDocumentId: form.diagramDocumentId,
		details: {
			...form.details,
			numericalRelation: orNull(form.numericalRelation),
			lengthMeters: intOrNull(form.lengthMeters),
			widthMeters: intOrNull(form.widthMeters),
		},
	};
}

/** The exercise as the library keeps it: the part of the training and the load belong to a training. */
export function toTemplate(input: ExerciseInput): ExerciseInput {
	return { ...input, part: "MAIN", durationMinutes: null, repetitions: null, restSeconds: null };
}

/** The same exercise content once trimmed and typed, so a change is a real one. */
export function sameExercise(a: ExerciseInput, b: ExerciseInput): boolean {
	return JSON.stringify(a) === JSON.stringify(b);
}

const LIMITS = {
	players: [0, 40],
	playersMax: [0, 40],
	durationMinutes: [0, 300],
	repetitions: [1, 99],
	restSeconds: [0, 3600],
	lengthMeters: [1, 60],
	widthMeters: [1, 60],
} as const;

type NumericField = keyof typeof LIMITS;

/** Whole number inside the limits the server accepts, or empty. */
export function numberProblem(field: NumericField, value: string): boolean {
	if (value.trim() === "") return false;
	const n = Number(value);
	const [min, max] = LIMITS[field];
	return !Number.isInteger(n) || n < min || n > max;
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
export function exerciseProblem(form: ExerciseForm): "name" | NumericField | null {
	if (form.name.trim() === "") return "name";
	for (const field of Object.keys(LIMITS) as NumericField[]) {
		if (numberProblem(field, form[field])) return field;
	}
	if (rangeProblem(form)) return "playersMax";
	return null;
}

/** Minutes an exercise takes: how long one go lasts times how many goes. */
export function exerciseVolume(
	content: Pick<ExerciseInput, "durationMinutes" | "repetitions">,
): number {
	return (content.durationMinutes ?? 0) * (content.repetitions ?? 1);
}
