import { cleanup, render, screen, waitFor, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { MemoryRouter, Route, Routes } from "react-router";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { PanelBaseProvider, ReadOnlyProvider } from "@/contexts/ReadOnlyContext";
import { trainingOn } from "../attendance/trainingFixture";
import { TeamProvider } from "./TeamContext";
import { PlansToTrainings, TrainingsLayout } from "./TrainingsLayout";
import { TrainingsMonthPage, TrainingsWeekPage, TrainingsYearPage } from "./TrainingViews";

const api = vi.hoisted(() => ({
	fetchSeasonSettings: vi.fn(),
	fetchCalendar: vi.fn(),
	createEvent: vi.fn(),
	updateEvent: vi.fn(),
	deleteEvent: vi.fn(),
	deleteEvents: vi.fn(),
}));
vi.mock("@/api/coachCalendar", async (original) => ({
	...(await original<typeof import("@/api/coachCalendar")>()),
	...api,
}));
vi.mock("@/utils/dateUtils", async (original) => ({
	...(await original<typeof import("@/utils/dateUtils")>()),
	todayIso: () => "2026-12-18",
}));

const settings = { trainingStart: "2026-09-01", trainingEnd: "2027-07-31", configured: true };
const events = [
	trainingOn("a", "2026-12-11", { attendance: { present: 9, total: 12 } }),
	trainingOn("b", "2026-12-18"),
	trainingOn("meeting", "2026-12-16", { type: "MEETING_PARENTS", title: "Reunião de pais" }),
	trainingOn("c", "2027-01-08"),
];
const holiday = {
	id: "h",
	season: "2026/2027",
	kind: "HOLIDAY",
	name: "Natal",
	startDate: "2026-12-25",
	endDate: "2026-12-25",
	teamId: null,
};

function show(path = "treinos/mes", options: { readOnly?: boolean; schedule?: [] } = {}) {
	render(
		<MemoryRouter initialEntries={[`/treinador/equipas/t1/${path}`]}>
			<PanelBaseProvider base="/treinador">
				<TeamProvider
					value={{
						teamId: "t1",
						teamName: "Iniciação",
						sport: "Dança Criativa",
						level: "",
						schedule: options.schedule,
					}}
				>
					<ReadOnlyProvider readOnly={options.readOnly ?? false}>
						<Routes>
							<Route path="/treinador/equipas/t1">
								<Route path="treinos" element={<TrainingsLayout />}>
									<Route path="semana" element={<TrainingsWeekPage />} />
									<Route path="mes" element={<TrainingsMonthPage />} />
									<Route path="ano" element={<TrainingsYearPage />} />
								</Route>
								<Route path="planos" element={<PlansToTrainings />}>
									<Route path="microciclo" element={null} />
									<Route path="macrociclo" element={null} />
								</Route>
							</Route>
						</Routes>
					</ReadOnlyProvider>
				</TeamProvider>
			</PanelBaseProvider>
		</MemoryRouter>,
	);
}

beforeEach(() => {
	for (const fn of Object.values(api)) fn.mockReset();
	api.fetchSeasonSettings.mockResolvedValue(settings);
	api.fetchCalendar.mockImplementation(async () => ({
		settings,
		events,
		blackouts: [holiday],
		notes: [],
	}));
});
afterEach(cleanup);

describe("TrainingsLayout", () => {
	it("shows the month: its trainings, the other events and the holidays", async () => {
		show();
		expect(await screen.findByRole("heading", { name: "dezembro de 2026" })).toBeInTheDocument();
		const list = screen.getByRole("region", { name: "Este mês" });
		expect(within(list).getAllByRole("listitem")).toHaveLength(3);
		expect(within(list).getByRole("link", { name: /9 de 12/ })).toHaveAttribute(
			"href",
			"/treinador/equipas/t1/presencas/a",
		);
		expect(within(list).getByText("Reunião de pais")).toBeInTheDocument();
		expect(screen.getByText(/Feriados e pausas: 25 Natal/)).toBeInTheDocument();
	});

	it("deletes the trainings chosen across months, saying how many have attendance", async () => {
		api.deleteEvents.mockResolvedValue(undefined);
		show();
		await userEvent.click(await screen.findByRole("button", { name: "Selecionar" }));
		await userEvent.click(screen.getByRole("button", { name: "Selecionar todos" }));
		await userEvent.click(screen.getByRole("button", { name: "Seguinte" }));
		await userEvent.click(screen.getByRole("checkbox", { name: /8 de janeiro/ }));
		await userEvent.click(screen.getByRole("button", { name: "Apagar 3" }));
		const confirm = await screen.findByRole("dialog", { name: "Apagar 3 treinos?" });
		expect(confirm).toHaveTextContent("1 já tem presenças");
		await userEvent.click(within(confirm).getByRole("button", { name: "Apagar 3" }));
		await waitFor(() => expect(api.deleteEvents).toHaveBeenCalledWith("t1", ["a", "b", "c"]));
		expect(await screen.findByRole("button", { name: "Selecionar" })).toBeInTheDocument();
	});

	it("goes from the year to a month, and keeps that month's week", async () => {
		show("treinos/ano");
		await userEvent.click(await screen.findByRole("button", { name: /janeiro 2027: 1 treino/ }));
		expect(await screen.findByRole("heading", { name: "janeiro de 2027" })).toBeInTheDocument();
		await userEvent.click(screen.getByRole("link", { name: "Semana" }));
		expect(
			await screen.findByRole("heading", { name: "28 de dezembro a 3 de janeiro" }),
		).toBeInTheDocument();
	});

	it("adds a training from a free day of the week, at the team's usual time", async () => {
		api.createEvent.mockResolvedValue(trainingOn("new", "2026-12-17"));
		show("treinos/semana");
		await userEvent.click(
			await screen.findByRole("button", { name: /Novo treino em quinta-feira, 17/ }),
		);
		await userEvent.click(screen.getByRole("button", { name: "Criar treino" }));
		await waitFor(() =>
			expect(api.createEvent).toHaveBeenCalledWith(
				"t1",
				expect.objectContaining({
					type: "TRAINING",
					startsAt: "2026-12-17T17:15:00.000Z",
					location: "Ginásio Pequeno",
				}),
			),
		);
		await waitFor(() => expect(screen.queryByRole("dialog")).toBeNull());
	});

	it("opens an event of another kind to be changed", async () => {
		show("treinos/semana");
		await userEvent.click(await screen.findByRole("button", { name: /Reunião de pais/ }));
		expect(screen.getByRole("dialog", { name: "Evento" })).toBeInTheDocument();
	});

	it("adds, chooses and opens nothing on a team the coach can only read", async () => {
		show("treinos/mes", { readOnly: true });
		await screen.findByRole("heading", { name: "dezembro de 2026" });
		expect(screen.queryByRole("button", { name: "Novo treino" })).toBeNull();
		expect(screen.queryByRole("button", { name: "Selecionar" })).toBeNull();
		expect(screen.queryByRole("button", { name: /Reunião/ })).toBeNull();
	});

	it("explains a team without a schedule", async () => {
		api.fetchCalendar.mockResolvedValue({ settings, events: [], blackouts: [], notes: [] });
		show("treinos/mes", { schedule: [] });
		expect(await screen.findByText(/ainda não tem horário/)).toBeInTheDocument();
	});
});

describe("PlansToTrainings", () => {
	it.each([
		["planos", /dezembro de 2026/],
		["planos/microciclo", /14 a 20 de dezembro/],
	])("opens the old address %s in its new place", async (path, heading) => {
		show(path);
		expect(await screen.findByRole("heading", { name: heading })).toBeInTheDocument();
	});

	it("opens the macrociclo on the year", async () => {
		show("planos/macrociclo");
		expect(await screen.findByRole("button", { name: /dezembro 2026/ })).toBeInTheDocument();
	});
});
