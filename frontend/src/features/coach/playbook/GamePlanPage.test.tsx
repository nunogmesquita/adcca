import { cleanup, render, screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { GamePlanPage } from "./GamePlanPage";
import { testMove, testPlaybook } from "./testPlaybook";

const plans = vi.hoisted(() => ({ fetchGamePlan: vi.fn(), saveGamePlan: vi.fn() }));
const cadernos = vi.hoisted(() => ({ fetchPlaybook: vi.fn() }));
vi.mock("@/api/coachGamePlan", () => plans);
vi.mock("@/api/coachPlaybook", () => cadernos);
vi.mock("../teams/TeamContext", () => ({
	useTeamContext: () => ({ teamId: "t1", teamName: "Iniciados A" }),
}));
vi.mock("../teams/GameContext", () => ({
	useGame: () => ({
		event: { id: "g1", startsAt: "2026-11-08T11:00:00Z", game: { opponent: "CD Vale Verde" } },
	}),
}));

afterEach(cleanup);

describe("GamePlanPage", () => {
	beforeEach(() => vi.clearAllMocks());

	it("adds a caderno move with a note for this game and saves the plan", async () => {
		plans.fetchGamePlan.mockResolvedValue({
			exists: false,
			version: null,
			opponentNote: null,
			kickedOff: false,
			moves: [],
		});
		cadernos.fetchPlaybook.mockResolvedValue(testPlaybook());
		plans.saveGamePlan.mockImplementation(async (_t, _e, _v, opponentNote, moves) => ({
			exists: true,
			version: 0,
			opponentNote,
			kickedOff: false,
			moves: moves.map((m: { note: string }) => ({
				move: testMove(),
				note: m.note,
				chapter: "Saída",
			})),
		}));
		render(<GamePlanPage />);
		await userEvent.type(await screen.findByLabelText("Sobre o adversário"), "Pressionam alto.");
		await userEvent.click(screen.getByRole("button", { name: "Juntar do caderno" }));
		await userEvent.click(screen.getByRole("checkbox", { name: /Jogo direto no pivô/ }));
		await userEvent.click(screen.getByRole("button", { name: "Juntar" }));
		await userEvent.type(screen.getByLabelText("Nota para este jogo"), "Se os alas saltarem");
		await userEvent.click(screen.getByRole("button", { name: "Guardar plano" }));
		await waitFor(() =>
			expect(plans.saveGamePlan).toHaveBeenCalledWith("t1", "g1", null, "Pressionam alto.", [
				{ moveId: "m1", note: "Se os alas saltarem" },
			]),
		);
		expect(await screen.findByText("Plano de jogo guardado.")).toBeTruthy();
	});

	it("says the moves stay as they were once the game has started", async () => {
		plans.fetchGamePlan.mockResolvedValue({
			exists: true,
			version: 2,
			opponentNote: null,
			kickedOff: true,
			moves: [{ move: testMove(), note: null, chapter: null }],
		});
		cadernos.fetchPlaybook.mockResolvedValue(testPlaybook());
		render(<GamePlanPage />);
		expect(await screen.findByText(/O jogo já começou/)).toBeTruthy();
		expect(
			screen.getByRole("button", { name: "Imprimir folha do banco" }).hasAttribute("disabled"),
		).toBe(false);
	});
});
