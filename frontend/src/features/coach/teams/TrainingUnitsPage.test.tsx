import { cleanup, render, screen, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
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
	deleteEvent: vi.fn(),
	deleteEvents: vi.fn(),
	createEvent: vi.fn(),
}));
vi.mock("@/api/coachCalendar", () => api);

const settings = {
	trainingStart: "2026-09-01",
	trainingEnd: "2027-07-31",
	defaultStart: "2026-09-01",
	defaultEnd: "2027-07-31",
	configured: true,
	generatedAt: null,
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
	it("lists the units after this week, and the ones before it, newest first, without this week's", async () => {
		api.fetchCalendar.mockResolvedValue(
			calendar([
				training("a", "2026-10-06", 11),
				training("b", "2026-10-08", 12),
				training("t", "2026-10-12", 13),
				training("c", "2026-10-14", 14),
				training("d", "2026-10-20", 15),
				training("e", "2026-10-22", 16),
			]),
		);
		show();

		const upcoming = await screen.findByRole("region", { name: "Próximas" });
		expect(
			within(upcoming)
				.getAllByText(/^UT \d+/)
				.map((e) => e.textContent),
		).toEqual(["UT 15", "UT 16"]);
		const week = screen.getByRole("region", { name: "Microciclo atual" });
		expect(within(week).getByText("Hoje")).toBeInTheDocument();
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

		const week = await screen.findByRole("region", { name: "Microciclo atual" });
		const link = within(week).getByRole("link", { name: /UT 13/ });
		expect(link).toHaveAttribute("href", "/treinador/equipas/t1/treinos/c");
		// The link is the UT's name and stretches over its card, which says when and where.
		const unit = link.closest("li");
		expect(unit).toHaveTextContent("18:00–19:30");
		expect(unit).toHaveTextContent("Pavilhão");
	});

	it("cancels an upcoming unit from its card after confirming", async () => {
		api.deleteEvent.mockReset().mockResolvedValue(undefined);
		api.fetchCalendar.mockResolvedValue(
			calendar([training("a", "2026-10-06", 11), training("d", "2026-10-20", 12)]),
		);
		show();
		const upcoming = await screen.findByRole("region", { name: "Próximas" });
		const done = screen.getByRole("region", { name: "Realizadas" });
		expect(within(done).queryByRole("button", { name: /Desmarcar/ })).toBeNull();
		expect(within(done).getByRole("button", { name: "Apagar UT 11" })).toBeTruthy();

		await userEvent.click(within(upcoming).getByRole("button", { name: "Desmarcar UT 12" }));
		const confirm = await screen.findByRole("dialog", { name: "Desmarcar a UT 12?" });
		await userEvent.click(within(confirm).getByRole("button", { name: "Desmarcar treino" }));

		expect(api.deleteEvent).toHaveBeenCalledWith("t1", "d");
		expect(api.fetchCalendar).toHaveBeenCalledTimes(2);
	});

	it("deletes a unit already done, warning that its attendance goes with it", async () => {
		api.deleteEvent.mockReset().mockResolvedValue(undefined);
		api.fetchCalendar.mockResolvedValue(calendar([training("a", "2026-10-06", 11)]));
		show();
		const done = await screen.findByRole("region", { name: "Realizadas" });
		await userEvent.click(within(done).getByRole("button", { name: "Apagar UT 11" }));
		const confirm = await screen.findByRole("dialog", { name: "Apagar a UT 11?" });
		expect(within(confirm).getByText(/presenças/)).toBeTruthy();
		await userEvent.click(within(confirm).getByRole("button", { name: "Apagar treino" }));
		expect(api.deleteEvent).toHaveBeenCalledWith("t1", "a");
	});

	it("deletes several units at once, a whole column or a few ticked", async () => {
		api.deleteEvents.mockReset().mockResolvedValue(undefined);
		api.fetchCalendar.mockResolvedValue(
			calendar([
				training("a", "2026-10-01", 10),
				training("b", "2026-10-06", 11),
				training("d", "2026-10-20", 12),
			]),
		);
		show();
		const done = await screen.findByRole("region", { name: "Realizadas" });
		await userEvent.click(within(done).getByRole("button", { name: "Selecionar todas" }));
		const upcoming = screen.getByRole("region", { name: "Próximas" });
		await userEvent.click(within(upcoming).getByRole("checkbox", { name: "Selecionar UT 12" }));
		await userEvent.click(screen.getByRole("button", { name: "Apagar (3)" }));
		const confirm = await screen.findByRole("dialog", { name: "Apagar 3 treino(s)?" });
		await userEvent.click(within(confirm).getByRole("button", { name: "Apagar (3)" }));
		expect(api.deleteEvents).toHaveBeenCalledWith("t1", ["b", "a", "d"]);
		expect(screen.getAllByRole<HTMLInputElement>("checkbox").some((c) => c.checked)).toBe(false);
	});

	it("adds a new UT from the header, a training only", async () => {
		api.createEvent.mockReset().mockResolvedValue(undefined);
		api.fetchCalendar.mockResolvedValue(calendar([training("a", "2026-10-06", 11)]));
		show();
		await userEvent.click(await screen.findByRole("button", { name: /Nova UT/ }));
		const dialog = await screen.findByRole("dialog", { name: "Nova UT" });
		expect(within(dialog).queryByLabelText("Tipo de evento")).toBeNull();
		await userEvent.click(within(dialog).getByRole("button", { name: "Guardar evento" }));
		expect(api.createEvent).toHaveBeenCalledWith(
			"t1",
			expect.objectContaining({ type: "TRAINING" }),
		);
	});

	it("leaves games and other events out", async () => {
		api.fetchCalendar.mockResolvedValue(
			calendar([
				training("c", "2026-10-14", 13),
				training("d", "2026-10-20", 14),
				training("n", "2026-10-21", 0, { type: "MEETING_PARENTS", utNumber: null }),
				training("m", "2026-10-15", 0, { type: "MEETING_PARENTS", utNumber: null }),
			]),
		);
		show();

		const upcoming = await screen.findByRole("region", { name: "Próximas" });
		expect(within(upcoming).getAllByRole("link")).toHaveLength(1);
		const week = screen.getByRole("region", { name: "Microciclo atual" });
		expect(within(week).getAllByRole("link")).toHaveLength(1);
	});

	it("lines up this week's units, done or not, above the two columns", async () => {
		api.fetchCalendar.mockResolvedValue(
			calendar([
				training("a", "2026-10-08", 11),
				training("b", "2026-10-12", 12),
				training("c", "2026-10-14", 13),
				training("d", "2026-10-16", 14),
				training("e", "2026-10-19", 15),
			]),
		);
		show();

		const week = await screen.findByRole("region", { name: "Microciclo atual" });
		expect(week).toHaveTextContent("Semana 7");
		expect(
			within(week)
				.getAllByText(/^UT \d+/)
				.map((e) => e.textContent),
		).toEqual(["UT 12", "UT 13", "UT 14"]);
	});

	it("paints a unit green once its plan is saved, whatever its attendance, and white until then", async () => {
		api.fetchCalendar.mockResolvedValue(
			calendar([
				training("a", "2026-10-06", 11, { planSaved: true }),
				training("b", "2026-10-08", 12),
			]),
		);
		show();
		const card = async (name: RegExp) =>
			(await screen.findByRole("link", { name })).closest("li")?.firstElementChild;
		expect(await card(/UT 11/)).toHaveClass("bg-status-success-bg");
		expect(await card(/UT 12/)).toHaveClass("bg-surface");
	});

	it("says when this week has no trainings", async () => {
		api.fetchCalendar.mockResolvedValue(calendar([training("a", "2026-10-08", 11)]));
		show();

		expect(await screen.findByText("Não há treinos esta semana.")).toBeInTheDocument();
	});

	it("says when there are no trainings yet", async () => {
		api.fetchCalendar.mockResolvedValue(calendar([]));
		show();

		expect(
			await screen.findByText("Ainda não há treinos. São criados a partir do horário da equipa."),
		).toBeInTheDocument();
	});

	it("puts the ones done and the next ones side by side, a few at a time", async () => {
		const done = Array.from({ length: 10 }, (_, i) =>
			training(`d${i}`, `2026-10-0${(i % 9) + 1}`, i + 1),
		);
		api.fetchCalendar.mockResolvedValue(calendar(done));
		show();

		const column = await screen.findByRole("region", { name: /Realizadas/ });
		expect(within(column).getAllByRole("listitem")).toHaveLength(8);
		await userEvent.click(within(column).getByRole("button", { name: "Ver mais (2)" }));
		expect(within(column).getAllByRole("listitem")).toHaveLength(10);
		expect(
			within(screen.getByRole("region", { name: /Próximas/ })).getByText(
				"Não há treinos marcados depois desta semana.",
			),
		).toBeInTheDocument();
	});
});
