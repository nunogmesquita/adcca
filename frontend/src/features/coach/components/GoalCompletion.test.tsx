import { cleanup, render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { afterEach, describe, expect, it, vi } from "vitest";
import type { LiveEvent } from "../live/liveGame";
import { GoalCompletion } from "./GoalCompletion";

vi.mock("../referencial/useReferencial", () => ({ useReferencial: () => null }));

afterEach(cleanup);

const goal = (id: string) =>
	({ id, type: "GOAL", team: "US", outcome: null, athleteId: null, details: null }) as LiveEvent;

describe("GoalCompletion", () => {
	it("goes through the goals one by one and closes after the last", async () => {
		const onSave = vi.fn().mockResolvedValue(undefined);
		const onClose = vi.fn();
		render(
			<GoalCompletion
				goals={[goal("g1"), goal("g2")]}
				players={[]}
				describe={(g) => `golo ${g.id}`}
				onSave={onSave}
				onClose={onClose}
			/>,
		);
		expect(screen.getByText("1 de 2 · golo g1")).toBeInTheDocument();
		// With no players recorded, only the origin is asked.
		await userEvent.selectOptions(screen.getByRole("combobox"), "JOGADA");
		await userEvent.click(screen.getByRole("button", { name: "Guardar golo" }));
		expect(await screen.findByText("2 de 2 · golo g2")).toBeInTheDocument();
		expect(screen.getByRole("combobox")).toHaveValue("");
		expect(onClose).not.toHaveBeenCalled();
		await userEvent.click(screen.getByRole("button", { name: "Guardar golo" }));
		expect(onSave.mock.calls.map(([g]) => [g.id, g.outcome])).toEqual([
			["g1", "JOGADA"],
			["g2", null],
		]);
		expect(onClose).toHaveBeenCalled();
	});

	it("stays on the goal and says why it could not be saved", async () => {
		const onClose = vi.fn();
		render(
			<GoalCompletion
				goals={[goal("g1")]}
				players={[]}
				describe={() => "golo"}
				onSave={vi.fn().mockRejectedValue(new Error("Sem permissão"))}
				onClose={onClose}
			/>,
		);
		await userEvent.click(screen.getByRole("button", { name: "Guardar golo" }));
		expect(await screen.findByText("Sem permissão")).toBeInTheDocument();
		expect(onClose).not.toHaveBeenCalled();
	});
});
