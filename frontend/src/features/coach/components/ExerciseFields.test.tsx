import { cleanup, render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { useState } from "react";
import { afterEach, describe, expect, it, vi } from "vitest";
import { type ExerciseForm, emptyExerciseForm } from "../library/exerciseForm";
import { ExerciseFields } from "./ExerciseFields";

// Data the screen loads on the side, not what these tests are about: it fails as it would offline.
vi.mock("@/api/coachReferencial", async (original) => ({
	...(await original<typeof import("@/api/coachReferencial")>()),
	fetchReferencial: vi.fn().mockRejectedValue(new Error("not under test")),
}));

afterEach(cleanup);

function Harness({
	initial,
	spy,
	inTraining = true,
}: {
	initial: ExerciseForm;
	spy: (f: ExerciseForm) => void;
	inTraining?: boolean;
}) {
	const [form, setForm] = useState(initial);
	return (
		<ExerciseFields
			form={form}
			upload={vi.fn()}
			inTraining={inTraining}
			onChange={(next) => {
				setForm(next);
				spy(next);
			}}
		/>
	);
}

describe("ExerciseFields", () => {
	it("edits the name and the numbers, keeping the part of the UT it was added to", async () => {
		const spy = vi.fn();
		render(<Harness initial={emptyExerciseForm("INITIAL")} spy={spy} />);
		expect(screen.queryByRole("combobox", { name: /^Parte do treino/ })).toBeNull();
		await userEvent.type(screen.getByLabelText(/Nome/), "Rondo");
		await userEvent.type(screen.getByLabelText("Duração (min ou m:ss)"), "10");
		expect(spy).toHaveBeenLastCalledWith(
			expect.objectContaining({ part: "INITIAL", duration: "10" }),
		);
		expect(spy.mock.calls.some(([f]) => f.name === "Rondo")).toBe(true);
	});

	it("only lets digits into the numeric fields", async () => {
		render(<Harness initial={emptyExerciseForm()} spy={vi.fn()} />);
		const players = screen.getByLabelText("Jogadores (mín.)");
		await userEvent.type(players, "a6b");
		expect(players).toHaveValue("6");
	});

	it("adds up the volume of one go times the number of goes", () => {
		render(
			<Harness
				initial={{ ...emptyExerciseForm(), duration: "10", repetitions: "3" }}
				spy={vi.fn()}
			/>,
		);
		expect(screen.getByText("Volume: 30 min")).toBeInTheDocument();
	});

	it("takes seconds as m:ss, and shows the volume the same way", () => {
		render(
			<Harness
				initial={{ ...emptyExerciseForm(), duration: "0:30", repetitions: "3" }}
				spy={vi.fn()}
			/>,
		);
		expect(screen.getByText("Volume: 1:30 min")).toBeInTheDocument();
	});

	it("warns when a number is out of range", () => {
		render(<Harness initial={{ ...emptyExerciseForm(), duration: "500" }} spy={vi.fn()} />);
		expect(
			screen.getByText("Escreva os minutos (4) ou minutos e segundos (0:30), até 300 minutos."),
		).toBeInTheDocument();
	});

	it("leaves the part and the load out of a library exercise", () => {
		render(<Harness initial={emptyExerciseForm()} spy={vi.fn()} inTraining={false} />);
		expect(screen.queryByRole("combobox", { name: /^Parte do treino/ })).toBeNull();
		for (const label of ["Duração (min ou m:ss)", "Frequência (séries)", "Pausa (s)"]) {
			expect(screen.queryByLabelText(label)).toBeNull();
		}
	});

	it("gives every typed field a placeholder", () => {
		render(<Harness initial={emptyExerciseForm()} spy={vi.fn()} />);
		for (const box of screen.getAllByRole("textbox")) {
			expect(box.getAttribute("placeholder")).toBeTruthy();
		}
	});

	it("shows the diagram field", () => {
		render(<Harness initial={emptyExerciseForm()} spy={vi.fn()} />);
		expect(screen.getByRole("link", { name: /tactical-board.com/ })).toBeInTheDocument();
	});
});
