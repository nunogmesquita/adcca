import { cleanup, render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { MemoryRouter } from "react-router";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { agenda, agendaGame } from "@/features/agenda/agendaFixtures";
import { AgendaPage } from "./AgendaPage";

const { mockFetchAgenda } = vi.hoisted(() => ({ mockFetchAgenda: vi.fn() }));
vi.mock("@/api/agenda", () => ({ fetchAgenda: mockFetchAgenda }));

beforeEach(() => {
	vi.useFakeTimers({ toFake: ["Date"] });
	vi.setSystemTime(new Date("2026-11-13T10:00:00Z"));
});

afterEach(() => {
	cleanup();
	vi.useRealTimers();
	vi.clearAllMocks();
});

const show = () =>
	render(
		<MemoryRouter>
			<AgendaPage />
		</MemoryRouter>,
	);

describe("AgendaPage", () => {
	it("lists the week's games by day, with the venue's map", async () => {
		mockFetchAgenda.mockResolvedValue(agenda({ games: [agendaGame()] }));
		show();
		expect(
			await screen.findByRole("heading", { name: "Sábado, 14 de novembro" }),
		).toBeInTheDocument();
		expect(screen.getByRole("link", { name: "Ver no mapa" })).toHaveAttribute("target", "_blank");
		expect(mockFetchAgenda).toHaveBeenCalledWith("2026-11-09", undefined);
	});

	it("moves week by week, comes back to this one, and filters by sport", async () => {
		mockFetchAgenda.mockResolvedValue(agenda());
		show();
		await userEvent.click(screen.getByRole("button", { name: "Semana seguinte" }));
		expect(mockFetchAgenda).toHaveBeenLastCalledWith("2026-11-16", undefined);
		await userEvent.click(screen.getByRole("button", { name: "Esta semana" }));
		expect(mockFetchAgenda).toHaveBeenLastCalledWith("2026-11-09", undefined);
		await userEvent.click(screen.getByRole("button", { name: "Voleibol" }));
		expect(mockFetchAgenda).toHaveBeenLastCalledWith("2026-11-09", "Voleibol");
		expect(await screen.findByText(/Sem jogos de Voleibol nesta semana/)).toBeInTheDocument();
	});
});
