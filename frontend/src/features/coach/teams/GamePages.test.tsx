import { cleanup, render, screen, waitFor, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { MemoryRouter, Route, Routes } from "react-router";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import type { TeamCalendar, TeamEvent } from "@/api/coachCalendar";
import type { CallUp } from "@/api/coachGames";
import type { FunctionDoc } from "@/api/coachTeams";
import { GameCallUpPage } from "./GameCallUpPage";
import { GameLayout } from "./GameLayout";
import { TeamProvider } from "./TeamContext";
import { featuresOfSport } from "./teamFeatures";

const cal = vi.hoisted(() => ({
	fetchSeasonSettings: vi.fn(),
	fetchCalendar: vi.fn(),
	updateEvent: vi.fn(),
	deleteEvent: vi.fn(),
	fetchAtStake: vi.fn(),
}));
const games = vi.hoisted(() => ({ fetchCallUp: vi.fn(), saveCallUp: vi.fn() }));
const att = vi.hoisted(() => ({ fetchGuestCandidates: vi.fn() }));
const teams = vi.hoisted(() => ({
	fetchFunctionDoc: vi.fn(),
	saveFunctionDoc: vi.fn(),
}));
vi.mock("@/api/coachCalendar", async (original) => ({
	...(await original<typeof import("@/api/coachCalendar")>()),
	...cal,
}));
vi.mock("@/api/coachGames", () => games);
vi.mock("@/api/coachAttendance", () => att);
vi.mock("@/api/coachTeams", () => teams);
const pdf = vi.hoisted(() => ({ callUpPdf: vi.fn(), printPdf: vi.fn(), downloadBlob: vi.fn() }));
vi.mock("../print/callUpSheet", () => ({ callUpPdf: pdf.callUpPdf }));
vi.mock("@/utils/pdfUtils", async (original) => ({
	...(await original<typeof import("@/utils/pdfUtils")>()),
	printPdf: pdf.printPdf,
	downloadBlob: pdf.downloadBlob,
}));
// Saving a coming game for offline fetches more, and has its own tests.
vi.mock("../live/useGameSnapshot", () => ({ useGameSnapshot: () => ({ wanted: false }) }));
vi.mock("@/api/opponentClubs", () => ({
	fetchClubs: vi.fn().mockResolvedValue([]),
	createClub: vi.fn(),
}));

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

function show(path: string, tactics?: string[]) {
	render(
		<MemoryRouter initialEntries={[path]}>
			<TeamProvider
				value={{
					teamId: "t1",
					teamName: "Iniciados A",
					sport: "Futsal",
					level: "Iniciados",
					tactics,
					features: tactics ? { ...featuresOfSport("Futsal"), tactics: true } : undefined,
				}}
			>
				<Routes>
					<Route path="/jogos" element={<p>Lista de jogos</p>} />
					<Route path="/jogos/:eventId" element={<GameLayout />}>
						<Route path="convocatoria" element={<GameCallUpPage />} />
					</Route>
				</Routes>
			</TeamProvider>
		</MemoryRouter>,
	);
}

beforeEach(() => {
	for (const group of [cal, games, att, teams, pdf])
		for (const fn of Object.values(group)) fn.mockReset();
	cal.fetchSeasonSettings.mockResolvedValue(calendar.settings);
	cal.fetchCalendar.mockImplementation(() => Promise.resolve(calendar));
	games.fetchCallUp.mockResolvedValue(callUp());
	pdf.callUpPdf.mockResolvedValue(new File(["pdf"], "convocatoria.pdf"));
	att.fetchGuestCandidates.mockResolvedValue([]);
	teams.fetchFunctionDoc.mockResolvedValue(doc());
});
afterEach(cleanup);

describe("GameLayout", () => {
	it("heads the game with the opponent, the day, the score and the two tabs", async () => {
		show("/jogos/g1/convocatoria");
		expect(await screen.findByRole("heading", { name: "ADCCA vs Académico" })).toBeInTheDocument();
		expect(screen.getAllByText(/sábado, 17 de outubro · 10:00 · Pavilhão/).length).toBeGreaterThan(
			0,
		);
		expect(screen.getByText("4 – 2")).toBeInTheDocument();
		const tabs = screen.getByRole("navigation", { name: "Secções do jogo" });
		expect(within(tabs).getByRole("link", { name: "Convocatória" })).toBeInTheDocument();
		expect(within(tabs).queryByRole("link", { name: "Funções" })).toBeNull();
		expect(within(tabs).queryByRole("link", { name: "Aquecimento" })).toBeNull();
		expect(screen.getByRole("link", { name: /Voltar aos jogos/ })).toHaveAttribute(
			"href",
			"/jogos",
		);
	});

	it("edits the result by clicking the score, keeping the rest of the game, with the event's version", async () => {
		cal.updateEvent.mockResolvedValue({});
		show("/jogos/g1/convocatoria");
		await screen.findByRole("heading", { name: "ADCCA vs Académico" });
		await userEvent.click(screen.getByRole("button", { name: "Editar resultado" }));
		const goalsFor = screen.getByLabelText("Golos ADCCA");
		expect(goalsFor).toHaveFocus();
		await userEvent.clear(goalsFor);
		await userEvent.type(goalsFor, "5");
		await userEvent.click(screen.getByRole("button", { name: "Guardar" }));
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

	it("edits the game's own settings from its page", async () => {
		cal.updateEvent.mockResolvedValue({});
		show("/jogos/g1/convocatoria");
		await screen.findByRole("heading", { name: "ADCCA vs Académico" });
		await userEvent.click(screen.getByRole("button", { name: "Editar jogo" }));
		const dialog = await screen.findByRole("dialog");
		const time = within(dialog).getByLabelText(/^Início/);
		await userEvent.clear(time);
		await userEvent.type(time, "17:30");
		await userEvent.click(within(dialog).getByRole("button", { name: "Guardar evento" }));
		await waitFor(() => expect(cal.updateEvent).toHaveBeenCalled());
		const [teamId, id, input] = cal.updateEvent.mock.calls[0] ?? [];
		expect([teamId, id, input.type, input.version, input.game.opponentClubId]).toEqual([
			"t1",
			"g1",
			"GAME",
			2,
			"c1",
		]);
		expect(input.startsAt).toBe("2026-10-17T16:30:00.000Z");
		await waitFor(() => expect(screen.queryByRole("dialog")).toBeNull());
	});

	it("opens the live game straight from the game's page", async () => {
		show("/jogos/g1/convocatoria", ["GR+3x1"]);
		expect(await screen.findByRole("link", { name: /Abrir jogo ao vivo/ })).toHaveAttribute(
			"href",
			"/jogos/g1/ao-vivo",
		);
	});

	it("says so when the game is not on the team's calendar", async () => {
		show("/jogos/nope/convocatoria");
		expect(await screen.findByText("Equipa não encontrada")).toBeInTheDocument();
	});
});

describe("GameCallUpPage", () => {
	it("asks for no planned tactic, even when the team has tactics", async () => {
		show("/jogos/g1/convocatoria", ["1-2-1", "2-2"]);
		await screen.findByRole("button", { name: "Guardar convocatória" });
		expect(screen.queryByText("Tática prevista")).toBeNull();
	});

	it("saves the players called up", async () => {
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
		await userEvent.click(screen.getByRole("button", { name: "Guardar convocatória" }));
		await waitFor(() => expect(games.saveCallUp).toHaveBeenCalled());
		const input = games.saveCallUp.mock.calls[0]?.[2];
		expect(input).toMatchObject({
			version: null,
			players: [{ athleteId: "a", guest: false }],
		});
		expect(await screen.findByText("Convocatória guardada")).toBeInTheDocument();
	});

	it("prints only after the call-up is saved", async () => {
		show("/jogos/g1/convocatoria");
		const button = await screen.findByRole("button", { name: "Imprimir" });
		await userEvent.click(button);
		await waitFor(() => expect(pdf.printPdf).toHaveBeenCalled());
		expect(pdf.callUpPdf.mock.lastCall?.[0]).toMatchObject({ teamName: "Iniciados A" });
		await userEvent.click(screen.getByRole("button", { name: "Convocar Ana Reis" }));
		expect(screen.getByRole("button", { name: "Imprimir" })).toBeDisabled();
	});

	describe("sending to WhatsApp", () => {
		const calledUp = (overrides: Partial<CallUp> = {}) =>
			callUp({
				version: 0,
				players: callUp().players.map((p) => ({ ...p, called: true })),
				...overrides,
			});
		const upcoming = (status: "SCHEDULED" | "CANCELLED" = "SCHEDULED"): TeamCalendar => ({
			...calendar,
			events: [
				{
					...event,
					startsAt: "2099-10-17T09:00:00Z",
					endsAt: "2099-10-17T10:30:00Z",
					game: event.game && { ...event.game, status },
				},
			],
		});
		const sendButton = () => screen.findByRole("button", { name: "Enviar por WhatsApp" });

		beforeEach(() => {
			cal.fetchCalendar.mockImplementation(() => Promise.resolve(upcoming()));
			games.fetchCallUp.mockResolvedValue(
				calledUp({ whatsappGroupLink: "https://chat.whatsapp.com/abc" }),
			);
		});

		it("on a computer copies the message, downloads the PDF and opens the group", async () => {
			const user = userEvent.setup();
			const open = vi.spyOn(window, "open").mockReturnValue(null);
			show("/jogos/g1/convocatoria");
			await user.click(await sendButton());
			const dialog = await screen.findByRole("dialog");
			const message = within(dialog).getByLabelText("Mensagem");
			expect(message).toHaveDisplayValue(/\*Convocatória Iniciados A\*/);
			await user.type(message, " Tragam água.");
			await user.click(
				await within(dialog).findByRole("button", { name: "Copiar, descarregar e abrir grupo" }),
			);
			expect(await within(dialog).findByText(/Mensagem copiada e PDF descarregado/)).toBeVisible();
			expect(await navigator.clipboard.readText()).toMatch(/Tragam água\.$/);
			expect(pdf.downloadBlob).toHaveBeenCalled();
			expect(open.mock.lastCall?.[0]).toBe("https://chat.whatsapp.com/abc");
			open.mockRestore();
		});

		it("names the injured and says when the group is missing, and still sends", async () => {
			games.fetchCallUp.mockResolvedValue(
				calledUp({
					players: callUp().players.map((p) => ({
						...p,
						called: true,
						injured: p.athleteId === "a",
					})),
				}),
			);
			show("/jogos/g1/convocatoria");
			await userEvent.click(await sendButton());
			const dialog = await screen.findByRole("dialog");
			expect(within(dialog).getByText(/lesão em aberto: Ana Reis\./)).toBeInTheDocument();
			expect(within(dialog).getByText(/Falta o link do grupo Iniciados A/)).toBeInTheDocument();
			await waitFor(() =>
				expect(within(dialog).getByRole("button", { name: "Copiar e descarregar" })).toBeEnabled(),
			);
		});

		it("waits for the call-up to be saved and to have someone in it", async () => {
			show("/jogos/g1/convocatoria");
			expect(await sendButton()).toBeEnabled();
			await userEvent.click(screen.getByRole("button", { name: "Tirar Ana Reis da convocatória" }));
			expect(await sendButton()).toBeDisabled();
			cleanup();
			games.fetchCallUp.mockResolvedValue(callUp());
			show("/jogos/g1/convocatoria");
			expect(await sendButton()).toBeDisabled();
		});

		it("is not offered for a cancelled game", async () => {
			cal.fetchCalendar.mockImplementation(() => Promise.resolve(upcoming("CANCELLED")));
			show("/jogos/g1/convocatoria");
			await screen.findByRole("button", { name: "Imprimir" });
			expect(screen.queryByRole("button", { name: "Enviar por WhatsApp" })).toBeNull();
		});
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
});
