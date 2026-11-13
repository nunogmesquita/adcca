import { cleanup, render, screen, waitFor, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { MemoryRouter, Route, Routes } from "react-router";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import type { TeamCalendar, TeamEvent } from "@/api/coachCalendar";
import type { CallUp } from "@/api/coachGames";
import type { FunctionDoc } from "@/api/coachTeams";
import { GameCallUpPage } from "./GameCallUpPage";
import { GameFunctionsPage } from "./GameFunctionsPage";
import { GameLayout } from "./GameLayout";
import { TeamProvider } from "./TeamContext";

const cal = vi.hoisted(() => ({
	fetchSeasonSettings: vi.fn(),
	fetchCalendar: vi.fn(),
	updateEvent: vi.fn(),
}));
const games = vi.hoisted(() => ({ fetchCallUp: vi.fn(), saveCallUp: vi.fn() }));
const att = vi.hoisted(() => ({ fetchGuestCandidates: vi.fn() }));
const teams = vi.hoisted(() => ({
	fetchFunctionDoc: vi.fn(),
	saveFunctionDoc: vi.fn(),
	deleteFunctionOverride: vi.fn(),
}));
vi.mock("@/api/coachCalendar", () => cal);
vi.mock("@/api/coachGames", () => games);
vi.mock("@/api/coachAttendance", () => att);
vi.mock("@/api/coachTeams", () => teams);

const event: TeamEvent = {
	id: "g1",
	type: "GAME",
	title: null,
	startsAt: "2026-10-17T09:00:00Z",
	endsAt: "2026-10-17T10:30:00Z",
	location: null,
	notes: null,
	version: 2,
	utNumber: null,
	game: {
		homeAway: "HOME",
		opponent: "Académico",
		opponentClubId: "c1",
		opponentInitials: "AC",
		opponentCrestUrl: null,
		status: "SCHEDULED",
		competition: "Distrital",
		official: true,
		serie: null,
		round: null,
		venue: "Pavilhão",
		halfMinutes: 25,
		recordPlayers: true,
		result: {
			goalsFor: 4,
			goalsAgainst: 2,
			extraTimeFor: null,
			extraTimeAgainst: null,
			penaltiesFor: null,
			penaltiesAgainst: null,
		},
		externalSource: null,
		externalId: null,
	},
};

const calendar: TeamCalendar = {
	settings: {
		trainingStart: "2026-09-01",
		trainingEnd: "2027-07-31",
		defaultStart: "2026-09-01",
		defaultEnd: "2027-07-31",
		configured: true,
		generatedAt: null,
		wellnessEnabled: false,
	},
	events: [event],
	blackouts: [],
	notes: [],
};

const callUp = (overrides: Partial<CallUp> = {}): CallUp => ({
	eventId: "g1",
	version: null,
	maxPlayers: 14,
	meetingTime: null,
	meetingPlace: null,
	kit: null,
	notes: null,
	players: [
		{
			athleteId: "a",
			name: "Ana Reis",
			jerseyNumber: 7,
			position: null,
			birthYear: 2013,
			guest: false,
			called: false,
			injured: false,
		},
		{
			athleteId: "r",
			name: "Rui Costa",
			jerseyNumber: 9,
			position: null,
			birthYear: 2013,
			guest: false,
			called: false,
			injured: false,
		},
	],
	...overrides,
});

const doc = (overrides: Partial<FunctionDoc> = {}): FunctionDoc => ({
	kind: "GAME",
	version: null,
	override: false,
	moments: [{ id: "m1", name: "Pré-jogo" }],
	columns: [{ id: "c1", coachId: "c1", name: "Marta", functions: [], vacant: false }],
	cells: {},
	notes: "",
	updatedAt: null,
	updatedByName: null,
	...overrides,
});

function show(path: string) {
	render(
		<MemoryRouter initialEntries={[path]}>
			<TeamProvider
				value={{ teamId: "t1", teamName: "Iniciados A", sport: "Futsal", level: "Iniciados" }}
			>
				<Routes>
					<Route path="/jogos" element={<p>Lista de jogos</p>} />
					<Route path="/jogos/:eventId" element={<GameLayout />}>
						<Route path="convocatoria" element={<GameCallUpPage />} />
						<Route path="funcoes" element={<GameFunctionsPage />} />
					</Route>
				</Routes>
			</TeamProvider>
		</MemoryRouter>,
	);
}

beforeEach(() => {
	for (const group of [cal, games, att, teams])
		for (const fn of Object.values(group)) fn.mockReset();
	cal.fetchSeasonSettings.mockResolvedValue(calendar.settings);
	cal.fetchCalendar.mockImplementation(() => Promise.resolve(calendar));
	games.fetchCallUp.mockResolvedValue(callUp());
	att.fetchGuestCandidates.mockResolvedValue([]);
	teams.fetchFunctionDoc.mockResolvedValue(doc());
});
afterEach(cleanup);

describe("GameLayout", () => {
	it("heads the game with the opponent, the day, the score and the two tabs", async () => {
		show("/jogos/g1/convocatoria");
		expect(
			await screen.findByRole("heading", { name: "Iniciados A vs Académico" }),
		).toBeInTheDocument();
		// The same line is also on the printable call-up, outside the page.
		expect(screen.getAllByText(/sábado, 17 de outubro · 10:00 · Pavilhão/).length).toBeGreaterThan(
			0,
		);
		expect(screen.getByText("4 – 2")).toBeInTheDocument();
		const tabs = screen.getByRole("navigation", { name: "Secções do jogo" });
		expect(within(tabs).getByRole("link", { name: "Convocatória" })).toBeInTheDocument();
		expect(within(tabs).getByRole("link", { name: "Funções" })).toBeInTheDocument();
		expect(screen.getByRole("link", { name: /Voltar aos jogos/ })).toHaveAttribute(
			"href",
			"/jogos",
		);
	});

	it("saves a new result keeping the rest of the game, with the event's version", async () => {
		cal.updateEvent.mockResolvedValue({});
		show("/jogos/g1/convocatoria");
		await screen.findByRole("heading", { name: "Iniciados A vs Académico" });
		await userEvent.click(screen.getByText("Resultado", { selector: "summary" }));
		const goalsFor = screen.getByLabelText("Resultado · Golos da ADCCA");
		await userEvent.clear(goalsFor);
		await userEvent.type(goalsFor, "5");
		await userEvent.click(screen.getByRole("button", { name: "Guardar resultado" }));
		await waitFor(() => expect(cal.updateEvent).toHaveBeenCalled());
		const [teamId, id, input] = cal.updateEvent.mock.calls[0] ?? [];
		expect([
			teamId,
			id,
			input.version,
			input.game.opponentClubId,
			input.game.result.goalsFor,
			input.game.result.goalsAgainst,
		]).toEqual(["t1", "g1", 2, "c1", 5, 2]);
	});

	it("says so when the game is not on the team's calendar", async () => {
		show("/jogos/nope/convocatoria");
		expect(await screen.findByText("Equipa não encontrada")).toBeInTheDocument();
	});
});

describe("GameCallUpPage", () => {
	it("saves the call-up with the meeting as Lisbon time on the game's day", async () => {
		games.saveCallUp.mockImplementation(
			(_t: string, _e: string, input: { players: { athleteId: string }[] }) =>
				Promise.resolve(
					callUp({
						version: 0,
						players: callUp().players.map((p) => ({
							...p,
							called: input.players.some((i) => i.athleteId === p.athleteId),
						})),
					}),
				),
		);
		show("/jogos/g1/convocatoria");
		await userEvent.click(await screen.findByRole("button", { name: "Convocar Ana Reis" }));
		await userEvent.type(screen.getByLabelText(/Hora de encontro/), "09:30");
		await userEvent.click(screen.getByRole("button", { name: "Guardar convocatória" }));
		await waitFor(() => expect(games.saveCallUp).toHaveBeenCalled());
		const input = games.saveCallUp.mock.calls[0]?.[2];
		// 09:30 Lisbon on 17 October (summer time) is 08:30 UTC.
		expect(input).toMatchObject({
			version: null,
			meetingTime: "2026-10-17T08:30:00.000Z",
			players: [{ athleteId: "a", guest: false }],
		});
		expect(await screen.findByText("Convocatória guardada")).toBeInTheDocument();
	});

	it("prints only after the call-up is saved", async () => {
		const print = vi.spyOn(window, "print").mockImplementation(() => undefined);
		show("/jogos/g1/convocatoria");
		const button = await screen.findByRole("button", { name: "Imprimir convocatória" });
		await userEvent.click(button);
		expect(print).toHaveBeenCalled();
		await userEvent.click(screen.getByRole("button", { name: "Convocar Ana Reis" }));
		expect(screen.getByRole("button", { name: "Imprimir convocatória" })).toBeDisabled();
		print.mockRestore();
	});

	it("shows why saving failed and keeps the choices", async () => {
		games.saveCallUp.mockRejectedValue(new Error("Rui Costa tem uma lesão em aberto"));
		show("/jogos/g1/convocatoria");
		await userEvent.click(await screen.findByRole("button", { name: "Convocar Rui Costa" }));
		await userEvent.click(screen.getByRole("button", { name: "Guardar convocatória" }));
		expect(await screen.findByText("Rui Costa tem uma lesão em aberto")).toBeInTheDocument();
		expect(
			screen.getByRole("button", { name: "Tirar Rui Costa da convocatória" }),
		).toBeInTheDocument();
	});

	it("still shows the call-up when the Funções can't be loaded", async () => {
		teams.fetchFunctionDoc.mockImplementation(() => Promise.reject(new Error("Sem permissão")));
		show("/jogos/g1/convocatoria");
		expect(await screen.findByRole("button", { name: "Convocar Ana Reis" })).toBeInTheDocument();
	});
});

describe("GameFunctionsPage", () => {
	it("starts from the team's version and says that changes stay with this game", async () => {
		show("/jogos/g1/funcoes");
		expect(await screen.findByText(/A usar as funções da equipa/)).toBeInTheDocument();
		expect(teams.fetchFunctionDoc).toHaveBeenCalledWith("t1", "game", "g1");
		expect(screen.queryByRole("button", { name: "Usar as da equipa" })).not.toBeInTheDocument();
	});

	it("saves a version for this game only", async () => {
		teams.saveFunctionDoc.mockResolvedValue(doc({ override: true, version: 0, notes: "Só hoje" }));
		show("/jogos/g1/funcoes");
		await userEvent.type(
			await screen.findByRole("textbox", { name: "Notas adicionais" }),
			"Só hoje",
		);
		await userEvent.click(screen.getByRole("button", { name: "Guardar para este jogo" }));
		await waitFor(() => expect(teams.saveFunctionDoc).toHaveBeenCalled());
		expect(teams.saveFunctionDoc.mock.calls[0]?.[0]).toBe("t1");
		expect(teams.saveFunctionDoc.mock.calls[0]?.[3]).toBe("g1");
		expect(await screen.findByText(/Versão só para este jogo/)).toBeInTheDocument();
	});

	it("goes back to the team's version", async () => {
		teams.fetchFunctionDoc
			.mockResolvedValueOnce(doc({ override: true, version: 0, notes: "Do jogo" }))
			.mockResolvedValue(doc());
		teams.deleteFunctionOverride.mockResolvedValue(undefined);
		show("/jogos/g1/funcoes");
		await userEvent.click(await screen.findByRole("button", { name: "Usar as da equipa" }));
		await waitFor(() =>
			expect(teams.deleteFunctionOverride).toHaveBeenCalledWith("t1", "game", "g1"),
		);
		expect(await screen.findByText(/A usar as funções da equipa/)).toBeInTheDocument();
	});
});
