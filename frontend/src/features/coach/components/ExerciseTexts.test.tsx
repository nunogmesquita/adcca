import { cleanup, render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { afterEach, describe, expect, it, vi } from "vitest";
import { emptyExerciseForm } from "../library/exerciseForm";
import { ExerciseTexts } from "./ExerciseTexts";

afterEach(cleanup);

describe("ExerciseTexts", () => {
	it("asks for the four texts, the description first", () => {
		render(<ExerciseTexts form={emptyExerciseForm()} onChange={vi.fn()} />);
		expect(screen.getAllByRole("textbox").map((box) => box.getAttribute("placeholder"))).toEqual([
			"Como se organiza e se joga o exercício",
			"Ex.: Orientar o corpo antes de receber",
			"Ex.: Máximo de 2 toques",
			"Ex.: Olhar antes de receber e comunicar",
		]);
	});

	it("changes only the text being written", async () => {
		const onChange = vi.fn();
		const form = { ...emptyExerciseForm(), name: "Rondo" };
		render(<ExerciseTexts form={form} onChange={onChange} />);
		await userEvent.type(screen.getByLabelText("Condicionantes"), "2");
		expect(onChange).toHaveBeenCalledWith({ ...form, constraints: "2" });
	});
});
