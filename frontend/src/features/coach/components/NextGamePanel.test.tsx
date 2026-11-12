import { cleanup, render, screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { afterEach, describe, expect, it, vi } from "vitest";
import type { TeamEvent } from "@/api/coachCalendar";
import { NextGamePanel } from "./NextGamePanel";

afterEach(cleanup);

const game = {
	id: "g1",
	type: "GAME",
	startsAt: "2026-11-07T11:00:00Z",
	location: null,
	game: { homeAway: "AWAY", opponent: "GD Vilar", venue: "Pavilhão de Vilar" },
} as unknown as TeamEvent;

describe("NextGamePanel", () => {
	it("says when and where the next game is", () => {
		render(<NextGamePanel game={game} onSaveTactic={vi.fn()} />);
		expect(screen.getByText("11h00")).toBeTruthy();
		expect(screen.getByText("Pavilhão de Vilar, fora")).toBeTruthy();
	});

	it("has no logistics to fill in, and no tactic for a team that has none", () => {
		render(<NextGamePanel game={game} onSaveTactic={vi.fn()} />);
		expect(screen.queryByText("Logística")).toBeNull();
		expect(screen.queryByRole("combobox")).toBeNull();
	});

	it("saves the tactic the game starts with", async () => {
		const onSaveTactic = vi.fn().mockResolvedValue(undefined);
		render(<NextGamePanel game={game} tactics={["1-2-1", "2-2"]} onSaveTactic={onSaveTactic} />);

		await userEvent.selectOptions(screen.getByRole("combobox"), "2-2");
		await userEvent.click(screen.getByRole("button", { name: "Guardar tática" }));

		await waitFor(() => expect(onSaveTactic).toHaveBeenCalledWith("2-2"));
	});

	it("says so when the month has no game", () => {
		render(<NextGamePanel game={null} onSaveTactic={vi.fn()} />);
		expect(screen.getByText("Sem jogos este mês.")).toBeTruthy();
	});
});
