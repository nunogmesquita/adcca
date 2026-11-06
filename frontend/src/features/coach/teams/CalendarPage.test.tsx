import { cleanup, render, screen, waitFor, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { MemoryRouter } from "react-router";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import type { TeamCalendar } from "@/api/coachCalendar";
import { training } from "../components/calendarFixtures";
import { CalendarPage } from "./CalendarPage";
import { TeamProvider } from "./TeamContext";

const api = vi.hoisted(() => ({
	fetchSeasonSettings: vi.fn(),
	fetchCalendar: vi.fn(),
	saveSeasonSettings: vi.fn(),
	generateTrainings: vi.fn(),
	createEvent: vi.fn(),
	updateEvent: vi.fn(),
	deleteEvent: vi.fn(),
	addTeamBlackout: vi.fn(),
	removeTeamBlackout: vi.fn(),
	savePeriodNote: vi.fn(),
	EVENT_TYPES: [
		"TRAINING",
		"GAME",
		"GAME_ANALYSIS",
		"MEETING_ATHLETES",
		"MEETING_PARENTS",
		"OTHER",
	],
}));
vi.mock("@/api/coachCalendar", () => api);

const settings = (configured: boolean) => ({
	trainingStart: "2026-09-01",
	trainingEnd: "2027-07-31",
	defaultStart: "2026-09-01",
	defaultEnd: "2027-07-31",
	configured,
	generatedAt: null,
	wellnessEnabled: false,
});

const calendar = (configured = true, events = [training("a", "2026-10-13", 1)]): TeamCalendar => ({
	settings: settings(configured),
	events,
	blackouts: [],
	notes: [],
});

function show(
	schedule: { weekday: string; startTime: string; endTime: string }[] | undefined = undefined,
	sport = "Futsal",
) {
	render(
		<MemoryRouter>
			<TeamProvider
				value={{
					teamId: "t1",
					teamName: "Iniciados A",
					sport,
					level: "Iniciados",
					schedule,
				}}
			>
				<CalendarPage />
			</TeamProvider>
		</MemoryRouter>,
	);
}

beforeEach(() => {
	vi.useFakeTimers({ toFake: ["Date"] });
	vi.setSystemTime(new Date("2026-10-14T12:00:00Z"));
	for (const fn of Object.values(api))
		if (typeof fn === "function" && "mockReset" in fn) fn.mockReset();
	api.fetchSeasonSettings.mockResolvedValue(settings(true));
	api.fetchCalendar.mockImplementation(() => Promise.resolve(calendar()));
});
afterEach(() => {
	vi.useRealTimers();
	cleanup();
});

describe("CalendarPage", () => {
	it("opens on the agenda in a small window and lists the month's events", async () => {
		show();
		expect(await screen.findByText("UT 1")).toBeInTheDocument();
		expect(screen.getByRole("tab", { name: "Agenda" })).toHaveAttribute("aria-selected", "true");
		expect(screen.getByRole("heading", { name: "outubro de 2026" })).toBeInTheDocument();
	});

	it("loads the whole training season around the settings' dates", async () => {
		show();
		await screen.findByText("UT 1");
		expect(api.fetchCalendar).toHaveBeenCalledWith("t1", "2026-08-18", "2027-08-14");
	});

	it("switches views and moves between weeks and months", async () => {
		show();
		await screen.findByText("UT 1");
		await userEvent.click(screen.getByRole("tab", { name: "Semana" }));
		expect(screen.getByRole("heading", { name: /Semana 42/ })).toBeInTheDocument();
		await userEvent.click(screen.getByRole("button", { name: "Seguinte" }));
		expect(screen.getByRole("heading", { name: /Semana 43/ })).toBeInTheDocument();

		await userEvent.click(screen.getByRole("tab", { name: "Mês" }));
		await userEvent.click(screen.getByRole("button", { name: "Seguinte" }));
		expect(screen.getByRole("heading", { name: "novembro de 2026" })).toBeInTheDocument();
		await userEvent.click(screen.getByRole("button", { name: "Hoje" }));
		expect(screen.getByRole("heading", { name: "outubro de 2026" })).toBeInTheDocument();
	});

	it("jumps from a day of the season view to that week", async () => {
		show();
		await screen.findByText("UT 1");
		await userEvent.click(screen.getByRole("tab", { name: "Época" }));
		await userEvent.click(screen.getByRole("button", { name: "2026-10-13: 1" }));
		expect(screen.getByRole("tab", { name: "Semana" })).toHaveAttribute("aria-selected", "true");
		expect(screen.getByRole("heading", { name: /Semana 42/ })).toBeInTheDocument();
	});

	it("creates an event and reloads the calendar", async () => {
		api.createEvent.mockResolvedValue({});
		show();
		await screen.findByText("UT 1");
		await userEvent.click(screen.getByRole("button", { name: "Novo evento" }));
		const dialog = screen.getByRole("dialog");
		await userEvent.click(within(dialog).getByRole("button", { name: "Guardar evento" }));
		await waitFor(() => expect(api.createEvent).toHaveBeenCalled());
		expect(api.createEvent.mock.calls[0]?.[0]).toBe("t1");
		await waitFor(() => expect(api.fetchCalendar.mock.calls.length).toBeGreaterThan(1));
	});

	it("edits an event, sending its version, and cancels it after confirming", async () => {
		api.updateEvent.mockResolvedValue({});
		api.deleteEvent.mockResolvedValue(undefined);
		show();
		await userEvent.click(await screen.findByRole("button", { name: /UT 1/ }));
		expect(screen.getByRole("link", { name: "Presenças" })).toHaveAttribute("href", "/presencas/a");
		await userEvent.click(screen.getByRole("button", { name: "Guardar evento" }));
		await waitFor(() =>
			expect(api.updateEvent).toHaveBeenCalledWith(
				"t1",
				"a",
				expect.objectContaining({ version: 0 }),
			),
		);

		await userEvent.click(await screen.findByRole("button", { name: /UT 1/ }));
		await userEvent.click(screen.getByRole("button", { name: "Desmarcar evento" }));
		await userEvent.click(
			screen.getAllByRole("button", { name: "Desmarcar evento" }).at(-1) as HTMLElement,
		);
		await waitFor(() => expect(api.deleteEvent).toHaveBeenCalledWith("t1", "a"));
	});

	it("saves the objectives of the month", async () => {
		api.savePeriodNote.mockResolvedValue(undefined);
		show();
		await screen.findByText("UT 1");
		await userEvent.click(screen.getByRole("tab", { name: "Mês" }));
		await userEvent.type(screen.getByRole("textbox", { name: /Objetivos/ }), "Posse de bola");
		await userEvent.click(screen.getByRole("button", { name: "Guardar objetivos" }));
		await waitFor(() =>
			expect(api.savePeriodNote).toHaveBeenCalledWith("t1", {
				kind: "MONTH",
				key: "2026-10",
				note: "Posse de bola",
			}),
		);
	});

	it("asks the coach to confirm the training period, starting today once the season is under way", async () => {
		api.fetchSeasonSettings.mockResolvedValue(settings(false));
		api.fetchCalendar.mockImplementation(() => Promise.resolve(calendar(false, [])));
		api.saveSeasonSettings.mockResolvedValue(settings(true));
		api.generateTrainings.mockResolvedValue(72);
		show([{ weekday: "TUESDAY", startTime: "18:00", endTime: "19:30" }]);

		expect(await screen.findByText("Período de treinos")).toBeInTheDocument();
		expect(api.generateTrainings).not.toHaveBeenCalled();
		await userEvent.click(screen.getByRole("button", { name: "Gerar treinos" }));

		await waitFor(() =>
			expect(api.saveSeasonSettings).toHaveBeenCalledWith("t1", {
				trainingStart: "2026-10-14",
				trainingEnd: "2027-07-31",
			}),
		);
		await waitFor(() => expect(api.generateTrainings).toHaveBeenCalledWith("t1"));
	});

	it("explains that a team without a schedule can't have trainings generated", async () => {
		api.fetchSeasonSettings.mockResolvedValue(settings(false));
		api.fetchCalendar.mockImplementation(() => Promise.resolve(calendar(false, [])));
		show([]);
		expect(await screen.findByText(/ainda não tem horário/)).toBeInTheDocument();
		expect(screen.queryByRole("button", { name: "Gerar treinos" })).not.toBeInTheDocument();
	});

	it("shows an error when the calendar can't be loaded", async () => {
		api.fetchSeasonSettings.mockImplementation(() => Promise.reject(new Error("Sem permissão")));
		show();
		expect(await screen.findByText("Sem permissão")).toBeInTheDocument();
	});

	describe("for a sport without planning", () => {
		it("offers the agenda, week and month, but no season plan or notes", async () => {
			show(undefined, "Xadrez");
			await screen.findByText("UT 1");
			expect(screen.getAllByRole("tab").map((tab) => tab.textContent)).toEqual([
				"Agenda",
				"Semana",
				"Mês",
			]);
			await userEvent.click(screen.getByRole("tab", { name: "Mês" }));
			expect(screen.queryByRole("textbox", { name: /Objetivos/ })).toBeNull();
		});

		it("opens a training to its attendance, with no plan link and no game among the kinds", async () => {
			show(undefined, "Xadrez");
			await userEvent.click(await screen.findByRole("button", { name: /UT 1/ }));
			const dialog = screen.getByRole("dialog");
			expect(within(dialog).getByRole("link", { name: "Presenças" })).toBeInTheDocument();
			expect(within(dialog).queryByRole("link", { name: /Abrir plano|plano/i })).toBeNull();
			expect(within(dialog).queryByRole("option", { name: "Jogo" })).toBeNull();
			expect(within(dialog).getByRole("option", { name: "Treino" })).toBeInTheDocument();
		});
	});
});
