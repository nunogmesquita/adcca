import { cleanup, render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { afterEach, describe, expect, it, vi } from "vitest";
import { trainingOn } from "../attendance/trainingFixture";
import { TrainingYear } from "./TrainingYear";

afterEach(cleanup);

describe("TrainingYear", () => {
	it("shows a month per button, with its count, and opens the one picked", async () => {
		const onSelectMonth = vi.fn();
		render(
			<TrainingYear
				from="2026-12-01"
				to="2027-02-28"
				today="2026-12-18"
				trainings={[
					trainingOn("a", "2026-12-11"),
					trainingOn("b", "2026-12-18"),
					trainingOn("c", "2027-01-08"),
				]}
				onSelectMonth={onSelectMonth}
			/>,
		);
		expect(screen.getAllByRole("button").map((b) => b.getAttribute("aria-label"))).toEqual([
			"dezembro 2026: 2 treinos",
			"janeiro 2027: 1 treino",
			"fevereiro 2027: Sem treinos",
		]);
		await userEvent.click(screen.getByRole("button", { name: /janeiro/ }));
		expect(onSelectMonth).toHaveBeenCalledWith("2027-01");
	});
});
