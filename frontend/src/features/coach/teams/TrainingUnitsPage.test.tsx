import { cleanup, render, screen, within } from "@testing-library/react";
import { MemoryRouter, Route, Routes } from "react-router";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import type { TeamCalendar, TeamEvent } from "@/api/coachCalendar";
import { PanelBaseProvider } from "@/contexts/ReadOnlyContext";
import { training } from "../components/calendarFixtures";
import { TeamProvider } from "./TeamContext";
import { TrainingUnitsPage } from "./TrainingUnitsPage";

const api = vi.hoisted(() => ({
	fetchSeasonSettings: vi.fn(),
	fetchCalendar: vi.fn(),
}));
vi.mock("@/api/coachCalendar", () => api);

const settings = {
	trainingStart: "2026-09-01",
	trainingEnd: "2027-07-31",
	defaultStart: "2026-09-01",
	defaultEnd: "2027-07-31",
	configured: true,
	generatedAt: null,
	wellnessEnabled: false,
};

const calendar = (events: TeamEvent[]): TeamCalendar => ({
	settings,
	events,
	blackouts: [],
	notes: [],
});

function show() {
	render(
		<MemoryRouter initialEntries={["/treinador/equipas/t1/ut"]}>
			<PanelBaseProvider base="/treinador">
				<TeamProvider
					value={{ teamId: "t1", teamName: "Iniciados A", sport: "Futsal", level: "Iniciados" }}
				>
					<Routes>
						<Route path="/treinador/equipas/:teamId/ut" element={<TrainingUnitsPage />} />
					</Routes>
				</TeamProvider>
			</PanelBaseProvider>
		</MemoryRouter>,
	);
}

beforeEach(() => {
	vi.useFakeTimers({ toFake: ["Date"] });
	vi.setSystemTime(new Date("2026-10-14T12:00:00Z"));
	api.fetchCalendar.mockReset();
	api.fetchSeasonSettings.mockReset().mockResolvedValue(settings);
});
afterEach(() => {
	vi.useRealTimers();
	cleanup();
});

describe("TrainingUnitsPage", () => {
	it("lists today's and the next units first, then the ones done, newest first", async () => {
		api.fetchCalendar.mockResolvedValue(
			calendar([
				training("a", "2026-10-06", 11),
				training("b", "2026-10-08", 12),
				training("c", "2026-10-14", 13),
				training("d", "2026-10-16", 14),
			]),
		);
		show();

		const upcoming = await screen.findByRole("region", { name: "Próximas" });
		expect(
			within(upcoming)
				.getAllByText(/^UT \d+/)
				.map((e) => e.textContent),
		).toEqual(["UT 13", "UT 14"]);
		expect(within(upcoming).getByText("Hoje")).toBeInTheDocument();
		const done = screen.getByRole("region", { name: "Realizadas" });
		expect(
			within(done)
				.getAllByText(/^UT \d+/)
				.map((e) => e.textContent),
		).toEqual(["UT 12", "UT 11"]);
	});

	it("opens each unit's plan, with when and where", async () => {
		api.fetchCalendar.mockResolvedValue(calendar([training("c", "2026-10-14", 13)]));
		show();

		const link = await screen.findByRole("link", { name: /UT 13/ });
		expect(link).toHaveAttribute("href", "/treinador/equipas/t1/treinos/c");
		expect(link).toHaveTextContent("18:00–19:30");
		expect(link).toHaveTextContent("Pavilhão");
	});

	it("leaves games and other events out", async () => {
		api.fetchCalendar.mockResolvedValue(
			calendar([
				training("c", "2026-10-14", 13),
				training("m", "2026-10-15", 0, { type: "MEETING_PARENTS", utNumber: null }),
			]),
		);
		show();

		await screen.findByText("UT 13");
		expect(screen.getAllByRole("link")).toHaveLength(1);
	});

	it("says when there are no trainings yet", async () => {
		api.fetchCalendar.mockResolvedValue(calendar([]));
		show();

		expect(await screen.findByText("Ainda não há treinos. Crie-os em Planos.")).toBeInTheDocument();
	});
});
