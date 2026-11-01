import { cleanup, render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { afterEach, describe, expect, it, vi } from "vitest";
import type { LiveEvent } from "../liveGame";
import { GoalDetailSheet } from "./GoalDetailSheet";

vi.mock("../../referencial/useReferencial", () => ({
	useReferencial: () => ({
		principles: [
			{ code: "D1", name: "Contenção", side: "DEFENSIVE" },
			{ code: "O1", name: "Progressão", side: "OFFENSIVE" },
		],
	}),
}));

afterEach(cleanup);

const goal = (team: "US" | "THEM") =>
	({ id: "g", type: "GOAL", team, outcome: null, athleteId: null, details: null }) as LiveEvent;
const players = [
	{ id: "a", name: "Rui", jerseyNumber: 4 },
	{ id: "b", name: "Tiago", jerseyNumber: 7 },
];

describe("GoalDetailSheet", () => {
	it("completes our goal with origin, scorer and assist", async () => {
		const onSave = vi.fn();
		render(
			<GoalDetailSheet goal={goal("US")} players={players} onSave={onSave} onCancel={vi.fn()} />,
		);
		const [origin, scorer, assist] = screen.getAllByRole("combobox") as HTMLElement[];
		await userEvent.selectOptions(origin as HTMLElement, "JOGADA");
		await userEvent.selectOptions(scorer as HTMLElement, "a");
		await userEvent.selectOptions(assist as HTMLElement, "b");
		await userEvent.click(screen.getByRole("button", { name: "Guardar golo" }));
		expect(onSave.mock.calls[0]?.[0]).toMatchObject({
			outcome: "JOGADA",
			athleteId: "a",
			details: { assistId: "b" },
		});
	});

	it("asks which defensive princípio failed on a goal against", async () => {
		const onSave = vi.fn();
		render(
			<GoalDetailSheet goal={goal("THEM")} players={players} onSave={onSave} onCancel={vi.fn()} />,
		);
		const [, principle] = screen.getAllByRole("combobox") as HTMLElement[];
		expect(screen.queryByRole("option", { name: "Progressão" })).toBeNull();
		await userEvent.selectOptions(principle as HTMLElement, "D1");
		await userEvent.click(screen.getByRole("button", { name: "Guardar golo" }));
		expect(onSave.mock.calls[0]?.[0].details.principle).toBe("D1");
	});
});
