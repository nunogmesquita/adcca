import { cleanup, render, screen, waitFor, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { MemoryRouter, Route, Routes } from "react-router";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import type { TeamCalendar } from "@/api/coachCalendar";
import { ReadOnlyProvider } from "@/contexts/ReadOnlyContext";
import { training } from "../components/calendarFixtures";
import { PlansIndex, PlansLayout } from "./PlansLayout";
import { MacrocicloPage, MesocicloPage, MicrocicloPage } from "./PlanViews";
import { TeamProvider } from "./TeamContext";
import { featuresOfSport } from "./teamFeatures";

const api = vi.hoisted(() => ({
	fetchSeasonSettings: vi.fn(),
	fetchCalendar: vi.fn(),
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
		readOnly?: boolean;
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
				<ReadOnlyProvider readOnly={options.readOnly ?? false}>
					<Routes>
						<Route path="/treinador/equipas/t1/treinos/a" element={<p>Página do treino</p>} />
						<Route path="/planos" element={<PlansLayout />}>
							<Route index element={<PlansIndex />} />
							<Route path="macrociclo" element={<MacrocicloPage />} />
							<Route path="mesociclo" element={<MesocicloPage />} />
							<Route path="microciclo" element={<MicrocicloPage />} />
						</Route>
					</Routes>
				</ReadOnlyProvider>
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

	it("opens the event of a day of the macrociclo, and a new training on a free day", async () => {
		show({ path: "/planos/macrociclo" });
		await userEvent.click(await screen.findByRole("button", { name: "2026-10-13: 1" }));
		expect(screen.getByRole("dialog", { name: "UT 1" })).toBeInTheDocument();
		await userEvent.keyboard("{Escape}");
		await userEvent.click(screen.getByRole("button", { name: "2026-10-14" }));
		const dialog = screen.getByRole("dialog", { name: "Novo evento" });
		expect(within(dialog).getByLabelText(/Dia/)).toHaveValue("2026-10-14");
		expect(within(dialog).getByLabelText(/Tipo/)).toHaveValue("TRAINING");
	});

	it("lists a day's events first when it has several", async () => {
		api.fetchCalendar.mockResolvedValue(
			calendar(true, [training("a", "2026-10-13", 1), training("b", "2026-10-13", 2)]),
		);
		show({ path: "/planos/macrociclo" });
		await userEvent.click(await screen.findByRole("button", { name: /^2026-10-13/ }));
		const dialog = screen.getByRole("dialog", { name: /13 de outubro/ });
		await userEvent.click(within(dialog).getByRole("button", { name: /UT 2/ }));
		expect(screen.getByRole("dialog", { name: "UT 2" })).toBeInTheDocument();
	});

	it("adds nothing and changes nothing when read-only", async () => {
		show({ path: "/planos/macrociclo", readOnly: true });
		expect(await screen.findByRole("button", { name: "2026-10-14" })).toBeDisabled();
		await userEvent.click(screen.getByRole("button", { name: "2026-10-13: 1" }));
		expect(screen.queryByRole("dialog")).toBeNull();
		expect(screen.getByText("Página do treino")).toBeInTheDocument();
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
		await userEvent.click(screen.getByRole("button", { name: "Editar" }));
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
		await userEvent.click(screen.getByRole("button", { name: "Eliminar" }));
		expect(api.deleteEvent).not.toHaveBeenCalled();
		await userEvent.click(screen.getByRole("button", { name: "Eliminar evento" }));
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

	it("explains that a team without a schedule has no trainings, and still shows the calendar", async () => {
		api.fetchCalendar.mockImplementation(() => Promise.resolve(calendar(false, [])));
		show({ schedule: [] });
		expect(await screen.findByText(/ainda não tem horário/)).toBeInTheDocument();
		expect(screen.getByRole("heading", { name: /Semana 42/ })).toBeInTheDocument();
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
			await userEvent.click(screen.getByRole("button", { name: "Ver detalhes" }));
			expect(screen.getByText("Página do treino")).toBeInTheDocument();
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
});
