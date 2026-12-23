import { cleanup, render, screen, waitFor, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { MemoryRouter, Route, Routes } from "react-router";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import type { TeamCalendar } from "@/api/coachCalendar";
import { training } from "../components/calendarFixtures";
import { PlansIndex, PlansLayout } from "./PlansLayout";
import { MacrocicloPage, MesocicloPage, MicrocicloPage } from "./PlanViews";
import { TeamProvider } from "./TeamContext";
import { featuresOfSport } from "./teamFeatures";

const api = vi.hoisted(() => ({
	fetchSeasonSettings: vi.fn(),
	fetchCalendar: vi.fn(),
	generateTrainings: vi.fn(),
	createEvent: vi.fn(),
	updateEvent: vi.fn(),
	deleteEvent: vi.fn(),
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

const planApi = vi.hoisted(() => ({ fetchSeasonPlan: vi.fn(), fetchWeekPlan: vi.fn() }));
vi.mock("@/api/coachPlan", () => planApi);

const settings = (configured: boolean) => ({
	trainingStart: "2026-09-01",
	trainingEnd: "2027-07-31",
	defaultStart: "2026-09-01",
	defaultEnd: "2027-07-31",
	configured,
	generatedAt: null,
});

const calendar = (configured = true, events = [training("a", "2026-10-13", 1)]): TeamCalendar => ({
	settings: settings(configured),
	events,
	blackouts: [],
	notes: [],
});

function show(
	options: {
		schedule?: { weekday: string; startTime: string; endTime: string }[];
		sport?: string;
		planning?: boolean;
		path?: string;
	} = {},
) {
	const sport = options.sport ?? "Futsal";
	const features = {
		...featuresOfSport(sport),
		...(options.planning ? { planning: "REQUIRED" as const } : {}),
	};
	render(
		<MemoryRouter initialEntries={[options.path ?? "/planos/microciclo"]}>
			<TeamProvider
				value={{
					teamId: "t1",
					teamName: "Iniciados A",
					sport,
					level: "Iniciados",
					schedule: options.schedule,
					features,
				}}
			>
				<Routes>
					<Route path="/planos" element={<PlansLayout />}>
						<Route index element={<PlansIndex />} />
						<Route path="macrociclo" element={<MacrocicloPage />} />
						<Route path="mesociclo" element={<MesocicloPage />} />
						<Route path="microciclo" element={<MicrocicloPage />} />
					</Route>
				</Routes>
			</TeamProvider>
		</MemoryRouter>,
	);
}

beforeEach(() => {
	vi.useFakeTimers({ toFake: ["Date"] });
	vi.setSystemTime(new Date("2026-10-14T12:00:00Z"));
	for (const fn of [...Object.values(api), ...Object.values(planApi)])
		if (typeof fn === "function" && "mockReset" in fn) fn.mockReset();
	api.fetchSeasonSettings.mockResolvedValue(settings(true));
	api.fetchCalendar.mockImplementation(() => Promise.resolve(calendar()));
	planApi.fetchWeekPlan.mockResolvedValue(null);
	planApi.fetchSeasonPlan.mockResolvedValue({
		competitiveStart: null,
		competitiveEnd: null,
		objectives: null,
		blocks: [],
	});
});
afterEach(() => {
	vi.useRealTimers();
	cleanup();
});

describe("PlansLayout", () => {
	it("opens on the microciclo of the week it is", async () => {
		show({ path: "/planos" });
		expect(await screen.findByText("UT 1")).toBeInTheDocument();
		expect(screen.getByRole("heading", { name: /Semana 42/ })).toBeInTheDocument();
	});

	it("offers the three cycles in the club's words, the year first", async () => {
		show();
		await screen.findByText("UT 1");
		const nav = screen.getByRole("navigation", { name: "Vista dos planos" });
		expect(
			within(nav)
				.getAllByRole("link")
				.map((link) => link.textContent),
		).toEqual(["Macrociclo", "Mesociclo", "Microciclo"]);
	});

	it("loads the whole training season around the settings' dates", async () => {
		show();
		await screen.findByText("UT 1");
		expect(api.fetchCalendar).toHaveBeenCalledWith("t1", "2026-08-18", "2027-08-14");
	});

	it("moves between weeks and months", async () => {
		show();
		await screen.findByText("UT 1");
		await userEvent.click(screen.getByRole("button", { name: "Seguinte" }));
		expect(screen.getByRole("heading", { name: /Semana 43/ })).toBeInTheDocument();

		await userEvent.click(screen.getByRole("link", { name: "Mesociclo" }));
		await userEvent.click(screen.getByRole("button", { name: "Seguinte" }));
		expect(screen.getByRole("heading", { name: "novembro de 2026" })).toBeInTheDocument();
		await userEvent.click(screen.getByRole("button", { name: "Hoje" }));
		expect(screen.getByRole("heading", { name: "outubro de 2026" })).toBeInTheDocument();
	});

	it("jumps from a day of the macrociclo to that week", async () => {
		show({ path: "/planos/macrociclo" });
		await userEvent.click(await screen.findByRole("button", { name: "2026-10-13: 1" }));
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
		await waitFor(() => expect(api.deleteEvent).toHaveBeenCalledWith("t1", "a", "ONE"));
	});

	it("saves the objectives of the month", async () => {
		api.savePeriodNote.mockResolvedValue(undefined);
		show({ path: "/planos/mesociclo" });
		await userEvent.type(
			await screen.findByRole("textbox", { name: /Objetivos/ }),
			"Posse de bola",
		);
		await userEvent.click(screen.getByRole("button", { name: "Guardar objetivos" }));
		await waitFor(() =>
			expect(api.savePeriodNote).toHaveBeenCalledWith("t1", {
				kind: "MONTH",
				key: "2026-10",
				note: "Posse de bola",
			}),
		);
	});

	it("generates the trainings from the period the activity sets, with no dates to fill in", async () => {
		api.fetchSeasonSettings.mockResolvedValue(settings(false));
		api.fetchCalendar.mockImplementation(() => Promise.resolve(calendar(false, [])));
		api.generateTrainings.mockResolvedValue(72);
		show({ schedule: [{ weekday: "TUESDAY", startTime: "18:00", endTime: "19:30" }] });

		expect(await screen.findByText("Período de treinos")).toBeInTheDocument();
		expect(screen.queryByLabelText(/treino/i)).not.toBeInTheDocument();
		expect(api.generateTrainings).not.toHaveBeenCalled();
		await userEvent.click(screen.getByRole("button", { name: "Gerar treinos" }));

		await waitFor(() => expect(api.generateTrainings).toHaveBeenCalledWith("t1"));
	});

	it("explains that a team without a schedule can't have trainings generated", async () => {
		api.fetchSeasonSettings.mockResolvedValue(settings(false));
		api.fetchCalendar.mockImplementation(() => Promise.resolve(calendar(false, [])));
		show({ schedule: [] });
		expect(await screen.findByText(/ainda não tem horário/)).toBeInTheDocument();
		expect(screen.queryByRole("button", { name: "Gerar treinos" })).not.toBeInTheDocument();
	});

	it("shows an error when the calendar can't be loaded", async () => {
		api.fetchSeasonSettings.mockImplementation(() => Promise.reject(new Error("Sem permissão")));
		show();
		expect(await screen.findByText("Sem permissão")).toBeInTheDocument();
	});

	describe("for a team that plans", () => {
		it("shows the plan in each cycle and the events to open under it", async () => {
			show({ planning: true, path: "/planos/mesociclo" });
			expect(await screen.findByRole("heading", { name: "Eventos do mês" })).toBeInTheDocument();
			expect(planApi.fetchSeasonPlan).toHaveBeenCalledWith("t1");
			await userEvent.click(screen.getAllByRole("button", { name: /UT 1/ }).at(-1) as HTMLElement);
			expect(screen.getByRole("dialog")).toBeInTheDocument();
			expect(screen.getByRole("link", { name: /Abrir plano|plano/i })).toHaveAttribute(
				"href",
				"/treinos/a",
			);
		});

		it("puts the season's objectives beside the other buttons on the macrociclo, with no new-block button", async () => {
			show({ planning: true, path: "/planos/macrociclo" });
			await userEvent.click(await screen.findByRole("button", { name: "Objetivos da época" }));
			expect(screen.getByRole("dialog")).toBeInTheDocument();
			expect(screen.queryByRole("button", { name: "Novo bloco" })).toBeNull();
		});

		it("keeps the season's objectives off the other cycles", async () => {
			show({ planning: true, path: "/planos/microciclo" });
			await screen.findByRole("button", { name: /Exportar|Imprimir/ });
			expect(screen.queryByRole("button", { name: "Objetivos da época" })).toBeNull();
		});

		it("offers an export of the three cycles, without the warm-up", async () => {
			show({ planning: true, path: "/planos/macrociclo" });
			await userEvent.click(await screen.findByRole("button", { name: /Exportar|Imprimir/ }));
			const dialog = await screen.findByRole("dialog");
			for (const name of ["Microciclo", "Mesociclo", "Macrociclo"]) {
				expect(within(dialog).getAllByText(name).length).toBeGreaterThan(0);
			}
			expect(within(dialog).queryByText("Aquecimento")).toBeNull();
		});

		it.each([
			["macrociclo", /^Macrociclo/],
			["mesociclo", /^Mesociclo/],
			["microciclo", /^Microciclo/],
		])("picks the view in sight first on an export from %s", async (path, name) => {
			show({ planning: true, path: `/planos/${path}` });
			await userEvent.click(await screen.findByRole("button", { name: /Exportar|Imprimir/ }));
			const dialog = await screen.findByRole("dialog");
			const picked = within(dialog)
				.getAllByRole("button")
				.filter((b) => b.getAttribute("aria-pressed") === "true");
			expect(picked).toHaveLength(1);
			expect(picked[0]?.textContent).toMatch(name);
		});
	});

	describe("for a sport without planning", () => {
		it("offers the month and the week, but no season view or notes, and never fetches a plan", async () => {
			show({ sport: "Xadrez" });
			await screen.findByText("UT 1");
			const nav = screen.getByRole("navigation", { name: "Vista dos planos" });
			expect(
				within(nav)
					.getAllByRole("link")
					.map((link) => link.textContent),
			).toEqual(["Mesociclo", "Microciclo"]);
			await userEvent.click(screen.getByRole("link", { name: "Mesociclo" }));
			expect(screen.queryByRole("textbox", { name: /Objetivos/ })).toBeNull();
			expect(planApi.fetchSeasonPlan).not.toHaveBeenCalled();
		});

		it("opens a training to its attendance, with no plan link and no game among the kinds", async () => {
			show({ sport: "Xadrez" });
			await userEvent.click(await screen.findByRole("button", { name: /UT 1/ }));
			const dialog = screen.getByRole("dialog");
			expect(within(dialog).getByRole("link", { name: "Presenças" })).toBeInTheDocument();
			expect(within(dialog).queryByRole("link", { name: /Abrir plano|plano/i })).toBeNull();
			expect(within(dialog).queryByRole("option", { name: "Jogo" })).toBeNull();
			expect(within(dialog).getByRole("option", { name: "Treino" })).toBeInTheDocument();
		});

		it("sends the macrociclo address to the week", async () => {
			show({ sport: "Xadrez", path: "/planos/macrociclo" });
			expect(await screen.findByText("UT 1")).toBeInTheDocument();
			expect(screen.getByRole("heading", { name: /Semana 42/ })).toBeInTheDocument();
		});
	});
});
