import { describe, expect, it } from "vitest";
import type { ExerciseContent } from "@/api/coachLibrary";
import { NO_DETAILS } from "@/api/coachLibrary";
import {
	emptyExerciseForm,
	exerciseProblem,
	exerciseVolume,
	numberProblem,
	sameExercise,
	toExerciseForm,
	toExerciseInput,
} from "./exerciseForm";

const content: ExerciseContent = {
	name: "Rondo 4x2",
	part: "INITIAL",
	form: "Jogo reduzido",
	space: "20x20",
	players: 6,
	constraints: null,
	objectives: "Circulação",
	description: null,
	durationMinutes: 10,
	repetitions: 3,
	restSeconds: 60,
	diagramDocumentId: "d1",
	diagramUrl: "https://s3/d1",
};

describe("exercise form", () => {
	it("round-trips an exercise, keeping the diagram and dropping the url when sending", () => {
		const input = toExerciseInput(toExerciseForm(content));
		expect(input).toEqual({
			name: "Rondo 4x2",
			part: "INITIAL",
			form: "Jogo reduzido",
			space: "20x20",
			players: 6,
			constraints: null,
			objectives: "Circulação",
			description: null,
			durationMinutes: 10,
			repetitions: 3,
			restSeconds: 60,
			diagramDocumentId: "d1",
			details: NO_DETAILS,
		});
		expect(input).not.toHaveProperty("diagramUrl");
	});

	it("sends blank fields as null and trims text", () => {
		const form = { ...emptyExerciseForm("FINAL"), name: "  Alongamentos ", form: "   " };
		expect(toExerciseInput(form)).toMatchObject({
			name: "Alongamentos",
			part: "FINAL",
			form: null,
			players: null,
			durationMinutes: null,
		});
	});

	it("needs a name and whole numbers inside the limits", () => {
		const ok = { ...emptyExerciseForm(), name: "Jogo" };
		expect(exerciseProblem(ok)).toBeNull();
		expect(exerciseProblem(emptyExerciseForm())).toBe("name");
		expect(exerciseProblem({ ...ok, durationMinutes: "301" })).toBe("durationMinutes");
		expect(exerciseProblem({ ...ok, repetitions: "0" })).toBe("repetitions");
		expect(exerciseProblem({ ...ok, players: "2.5" })).toBe("players");
		expect(exerciseProblem({ ...ok, restSeconds: "-1" })).toBe("restSeconds");
		expect(numberProblem("players", "")).toBe(false);
	});

	it("tells a real change from the same content", () => {
		const input = toExerciseInput(toExerciseForm(content));
		expect(sameExercise(input, { ...input })).toBe(true);
		expect(sameExercise(input, { ...input, players: 7 })).toBe(false);
	});

	it("an exercise takes the time of one go times the number of goes", () => {
		expect(exerciseVolume({ durationMinutes: 10, repetitions: 3 })).toBe(30);
		expect(exerciseVolume({ durationMinutes: 10, repetitions: null })).toBe(10);
		expect(exerciseVolume({ durationMinutes: null, repetitions: 3 })).toBe(0);
	});
});
