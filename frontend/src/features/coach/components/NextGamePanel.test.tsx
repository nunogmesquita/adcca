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
	game: { homeAway: "AWAY", opponent: "GD Vilar", venue: "Pavilhão de Vilar", travel: "Carrinhas" },
} as unknown as TeamEvent;

describe("NextGamePanel", () => {
	it("says when and where, and saves the logistics", async () => {
		const onSave = vi.fn().mockResolvedValue(undefined);
		render(<NextGamePanel game={game} onSave={onSave} />);
		expect(screen.getByText("11h00")).toBeTruthy();
		expect(screen.getByText("Pavilhão de Vilar, fora")).toBeTruthy();
		await userEvent.type(screen.getByLabelText("Refeição"), "Lanche");
		await userEvent.click(screen.getByRole("button", { name: "Guardar logística" }));
		await waitFor(() =>
			expect(onSave).toHaveBeenCalledWith({
				travel: "Carrinhas",
				trainsOnDay: null,
				meal: "Lanche",
				plannedTactic: null,
			}),
		);
	});

	it("says so when the month has no game", () => {
		render(<NextGamePanel game={null} onSave={vi.fn()} />);
		expect(screen.getByText("Sem jogos este mês.")).toBeTruthy();
	});
});
