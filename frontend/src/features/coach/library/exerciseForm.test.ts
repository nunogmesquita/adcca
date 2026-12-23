import { describe, expect, it } from "vitest";
import type { ExerciseContent } from "@/api/coachLibrary";
import { NO_DETAILS } from "@/api/coachLibrary";
import {
	emptyExerciseForm,
	exerciseProblem,
	exerciseVolume,
	numberProblem,
	playersText,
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
	playersMax: null,
	constraints: null,
	objectives: "Circulação",
	description: null,
	feedback: null,
	durationSeconds: 600,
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
			playersMax: null,
			constraints: null,
			objectives: "Circulação",
			description: null,
			feedback: null,
			durationSeconds: 600,
			repetitions: 3,
			restSeconds: 60,
			diagramDocumentId: "d1",
			drawing: null,
			details: NO_DETAILS,
			materials: [],
		});
		expect(input).not.toHaveProperty("diagramUrl");
	});

	it("round-trips the material, with quantities typed as text and sent as numbers", () => {
		const form = toExerciseForm({ ...content, materials: [{ item: "CONES", quantity: 5 }] });
		expect(form.materials).toEqual([{ item: "CONES", quantity: "5" }]);
		expect(toExerciseInput(form).materials).toEqual([{ item: "CONES", quantity: 5 }]);
	});

	it("needs every listed material to say how many, from 1 to 99", () => {
		const base = { ...emptyExerciseForm(), name: "Rondo", description: "Como se joga" };
		expect(exerciseProblem({ ...base, materials: [{ item: "CONES", quantity: "5" }] })).toBeNull();
		for (const quantity of ["", "0", "100"]) {
			expect(exerciseProblem({ ...base, materials: [{ item: "CONES", quantity }] })).toBe(
				"materials",
			);
		}
	});

	it("sends blank fields as null and trims text", () => {
		const form = { ...emptyExerciseForm("FINAL"), name: "  Alongamentos ", form: "   " };
		expect(toExerciseInput(form)).toMatchObject({
			name: "Alongamentos",
			part: "FINAL",
			form: null,
			players: null,
			durationSeconds: null,
		});
	});

	it("needs a name and whole numbers inside the limits", () => {
		const ok = { ...emptyExerciseForm(), name: "Jogo", description: "Como se joga" };
		expect(exerciseProblem(ok)).toBeNull();
		expect(exerciseProblem(emptyExerciseForm())).toBe("name");
		expect(exerciseProblem({ ...ok, description: "  " })).toBe("description");
		expect(exerciseProblem({ ...ok, duration: "301" })).toBe("duration");
		expect(exerciseProblem({ ...ok, duration: "0:75" })).toBe("duration");
		expect(exerciseProblem({ ...ok, duration: "0:30" })).toBeNull();
		expect(exerciseProblem({ ...ok, repetitions: "0" })).toBe("repetitions");
		expect(exerciseProblem({ ...ok, players: "2.5" })).toBe("players");
		expect(exerciseProblem({ ...ok, restSeconds: "-1" })).toBe("restSeconds");
		expect(numberProblem("players", "")).toBe(false);
	});

	it("takes a range of players, with the upper end over the lower one", () => {
		const ok = {
			...emptyExerciseForm(),
			name: "Jogo",
			description: "Como se joga",
			players: "8",
			playersMax: "10",
		};
		expect(exerciseProblem(ok)).toBeNull();
		expect(toExerciseInput(ok)).toMatchObject({ players: 8, playersMax: 10 });
		expect(toExerciseInput({ ...ok, playersMax: "8" }).playersMax).toBeNull();
		expect(exerciseProblem({ ...ok, playersMax: "7" })).toBe("playersMax");
		expect(exerciseProblem({ ...ok, players: "" })).toBe("playersMax");
		expect(playersText(8, 10)).toBe("8–10");
		expect(playersText(8, null)).toBe("8");
		expect(playersText(null, null)).toBeNull();
	});

	it("tells a real change from the same content", () => {
		const input = toExerciseInput(toExerciseForm(content));
		expect(sameExercise(input, { ...input })).toBe(true);
		expect(sameExercise(input, { ...input, players: 7 })).toBe(false);
	});

	it("an exercise takes the time of one go times the number of goes", () => {
		expect(exerciseVolume({ durationSeconds: 600, repetitions: 3 })).toBe(30);
		expect(exerciseVolume({ durationSeconds: 600, repetitions: null })).toBe(10);
		expect(exerciseVolume({ durationSeconds: null, repetitions: 3 })).toBe(0);
		expect(exerciseVolume({ durationSeconds: 30, repetitions: 3 })).toBe(1.5);
	});
});
