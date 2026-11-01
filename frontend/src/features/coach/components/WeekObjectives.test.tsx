import { cleanup, render, screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { afterEach, describe, expect, it, vi } from "vitest";
import { WeekObjectives } from "./WeekObjectives";

afterEach(cleanup);

const week = {
	weekStart: "2026-11-02",
	objectives: ["Nota antiga"],
	lastGameNotes: null,
	opponentNotes: null,
	sessions: [],
};

describe("WeekObjectives", () => {
	it("picks from the block and keeps what the week already had", async () => {
		const onSave = vi.fn().mockResolvedValue(undefined);
		render(
			<WeekObjectives
				week={week}
				offered={["Cobertura em cada 1x1"]}
				lastGame="V 4-2, CD Monte"
				onSave={onSave}
			/>,
		);
		expect(screen.getByText("V 4-2, CD Monte")).toBeTruthy();
		await userEvent.click(screen.getByRole("button", { name: "Cobertura em cada 1x1" }));
		await userEvent.click(screen.getByRole("button", { name: "Guardar semana" }));
		await waitFor(() => expect(onSave).toHaveBeenCalled());
		expect(onSave.mock.calls[0]?.[0].objectives).toEqual(["Nota antiga", "Cobertura em cada 1x1"]);
	});

	it("points to the block when there is nothing to pick", () => {
		render(
			<WeekObjectives
				week={{ ...week, objectives: [] }}
				offered={[]}
				lastGame={null}
				onSave={vi.fn()}
			/>,
		);
		expect(screen.getByText(/Acrescente objetivos ao bloco/)).toBeTruthy();
	});
});
