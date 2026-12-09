import { cleanup, render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { afterEach, describe, expect, it, vi } from "vitest";
import { NO_DETAILS } from "@/api/coachLibrary";
import { ExerciseForWho } from "./ExerciseForWho";

afterEach(cleanup);

const tagged = { ...NO_DETAILS, principles: ["O1"], fundamentos: ["F1"], actions: ["A1"] };

describe("ExerciseForWho", () => {
	it("starts as a field players' exercise", () => {
		render(<ExerciseForWho details={NO_DETAILS} onChange={vi.fn()} />);
		expect(screen.getByRole("radio", { name: /Jogadores de campo/ })).toBeChecked();
		expect(screen.getByRole("radio", { name: /Guarda-redes/ })).not.toBeChecked();
	});

	it("switching to the goalkeeper drops the tags, which do not carry over", async () => {
		const onChange = vi.fn();
		render(<ExerciseForWho details={tagged} onChange={onChange} />);
		await userEvent.click(screen.getByRole("radio", { name: /Guarda-redes/ }));
		expect(onChange).toHaveBeenCalledWith({
			...NO_DETAILS,
			goalkeeper: true,
			principles: [],
			fundamentos: [],
			actions: [],
		});
	});

	it("picking the side it already is changes nothing", async () => {
		const onChange = vi.fn();
		render(<ExerciseForWho details={tagged} onChange={onChange} />);
		await userEvent.click(screen.getByRole("radio", { name: /Jogadores de campo/ }));
		expect(onChange).not.toHaveBeenCalled();
	});
});
