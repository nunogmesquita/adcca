import { cleanup, render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { testMove } from "../testPlaybook";
import { PlaybookDrawer } from "./PlaybookDrawer";

const plans = vi.hoisted(() => ({ fetchGamePlan: vi.fn() }));
const store = vi.hoisted(() => ({ loadSnapshot: vi.fn() }));
vi.mock("@/api/coachGamePlan", () => plans);
vi.mock("../../live/liveQueue", () => ({ liveStore: () => store }));

afterEach(cleanup);

const plan = {
	exists: true,
	version: 1,
	opponentNote: "Pressionam alto.",
	kickedOff: true,
	moves: [
		{ move: testMove(), note: "Se os alas saltarem", chapter: "Saída de pressão" },
		{
			move: testMove({ id: "m2", title: "Canto 1" }),
			note: "Sinal: mão na cabeça",
			chapter: "Bolas paradas",
		},
	],
};

describe("PlaybookDrawer", () => {
	beforeEach(() => vi.clearAllMocks());

	it("opens the first move and steps through it, then switches move", async () => {
		plans.fetchGamePlan.mockResolvedValue(plan);
		render(<PlaybookDrawer teamId="t1" gameId="g1" onClose={() => {}} />);
		expect(await screen.findByText("Pressionam alto.")).toBeTruthy();
		expect(screen.getByRole("heading", { name: "Jogo direto no pivô" })).toBeTruthy();
		await userEvent.click(screen.getByRole("button", { name: "Passo 2" }));
		expect(screen.getByText("Passe longo")).toBeTruthy();
		await userEvent.click(screen.getByRole("button", { name: /Canto 1/ }));
		expect(screen.getByRole("heading", { name: "Canto 1" })).toBeTruthy();
		expect(screen.getByText("Sinal: mão na cabeça")).toBeTruthy();
		expect(screen.getByText("Só leitura.")).toBeTruthy();
	});

	it("reads the copy saved on the device when there is no network", async () => {
		plans.fetchGamePlan.mockRejectedValue(new TypeError("Failed to fetch"));
		store.loadSnapshot.mockResolvedValue({ plan });
		render(<PlaybookDrawer teamId="t1" gameId="g1" onClose={() => {}} />);
		expect(await screen.findByRole("heading", { name: "Jogo direto no pivô" })).toBeTruthy();
		expect(store.loadSnapshot).toHaveBeenCalledWith("g1");
		expect(screen.getByText(/Sem rede/)).toBeTruthy();
	});

	it("says when the game has no plan", async () => {
		plans.fetchGamePlan.mockResolvedValue({ ...plan, exists: false, moves: [] });
		render(<PlaybookDrawer teamId="t1" gameId="g1" onClose={() => {}} />);
		expect(await screen.findByText("Este jogo não tem plano de jogo.")).toBeTruthy();
	});
});
