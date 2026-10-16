import { cleanup, render, screen } from "@testing-library/react";
import { afterEach, describe, expect, it } from "vitest";
import type { TeamEvent } from "@/api/coachCalendar";
import type { ExerciseContent } from "@/api/coachLibrary";
import { type DraftExercise, emptyDraft } from "../plan/utPlan";
import { UtPlanSheet } from "./UtPlanSheet";

afterEach(cleanup);

const event: TeamEvent = {
	id: "ev1",
	type: "TRAINING",
	title: null,
	startsAt: "2026-10-13T17:00:00Z",
	endsAt: "2026-10-13T18:30:00Z",
	location: "Pavilhão ADCCA",
	notes: null,
	version: 0,
	utNumber: 12,
};

const content = (over: Partial<ExerciseContent>): ExerciseContent => ({
	name: "Ex",
	part: "MAIN",
	form: null,
	space: null,
	players: null,
	constraints: null,
	objectives: null,
	description: null,
	durationMinutes: null,
	repetitions: null,
	restSeconds: null,
	diagramDocumentId: null,
	diagramUrl: null,
	...over,
});
const ex = (key: string, over: Partial<ExerciseContent>): DraftExercise => ({
	key,
	sourceExerciseId: null,
	sourceVersion: null,
	content: content({ name: key, ...over }),
});

describe("UtPlanSheet", () => {
	it("prints the header, the objectives and each part with its exercises and totals", () => {
		render(
			<UtPlanSheet
				teamName="Iniciados A"
				event={event}
				sessionMinutes={90}
				draft={{
					...emptyDraft(),
					objectives: "Pressão pós-perda",
					material: "12 cones",
					observations: "Bom ritmo",
					exercises: [
						ex("Rondo", { part: "INITIAL", durationMinutes: 10, repetitions: 2, players: 6 }),
						ex("Jogo 5x5", { durationMinutes: 15, repetitions: 3, diagramUrl: "https://s3/d" }),
					],
				}}
			/>,
		);
		expect(screen.getByText(/Plano de treino · UT 12/)).toBeInTheDocument();
		expect(screen.getByText("Iniciados A")).toBeInTheDocument();
		expect(screen.getByText(/Pavilhão ADCCA/)).toBeInTheDocument();
		expect(screen.getByText("Pressão pós-perda")).toBeInTheDocument();
		expect(screen.getByText("Parte inicial")).toBeInTheDocument();
		expect(screen.getByText("Parte fundamental")).toBeInTheDocument();
		expect(screen.queryByText("Parte final")).not.toBeInTheDocument();
		expect(screen.getByText("Rondo")).toBeInTheDocument();
		expect(screen.getByText("65 min")).toBeInTheDocument();
		expect(screen.getByText("Bom ritmo")).toBeInTheDocument();
	});

	it("leaves out the notes when there are none", () => {
		render(<UtPlanSheet teamName="X" event={event} sessionMinutes={60} draft={emptyDraft()} />);
		expect(screen.queryByText("Observações e avaliação")).not.toBeInTheDocument();
	});
});
