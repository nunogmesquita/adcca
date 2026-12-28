import { cleanup, render, screen, waitFor, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { MemoryRouter, Route, Routes } from "react-router";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import type { TeamEvent } from "@/api/coachCalendar";
import type { CallUp } from "@/api/coachGames";
import { GAME_HOLD_KEY } from "@/auth/idleSession";
import { ev, starters } from "../live/liveFixtures";
import type { LiveEvent } from "../live/liveGame";
import { MemoryPendingStore, type PendingStore } from "../live/liveQueue";
import type { GameOutletContext } from "./GameContext";
import { LiveGamePage } from "./LiveGamePage";
import { TeamProvider } from "./TeamContext";

const live = vi.hoisted(() => ({
	fetchLive: vi.fn(),
	takeLock: vi.fn(),
	heartbeat: vi.fn(),
	releaseLock: vi.fn(),
	sendEvents: vi.fn(),
	correctEvent: vi.fn(),
	deleteEvent: vi.fn(),
	resetLog: vi.fn(),
}));
const games = vi.hoisted(() => ({ fetchCallUp: vi.fn() }));
vi.mock("@/api/coachLive", () => live);
vi.mock("@/api/coachGames", () => games);
const queue = vi.hoisted(() => ({ store: null as PendingStore | null }));
vi.mock("../live/liveQueue", async (original) => {
	const actual = await original<typeof import("../live/liveQueue")>();
	return { ...actual, liveStore: () => queue.store };
});

const game: TeamEvent = {
	id: "g1",
	type: "GAME",
	title: null,
	startsAt: "2026-10-17T09:00:00Z",
	endsAt: "2026-10-17T10:30:00Z",
	location: null,
	notes: null,
	version: 0,
	utNumber: null,
	game: {
		homeAway: "HOME",
		opponent: "Académico",
		competition: null,
		official: true,
		serie: null,
		round: null,
		venue: null,
		halfMinutes: 25,
		recordPlayers: true,
		result: {
			goalsFor: null,
			goalsAgainst: null,
			extraTimeFor: null,
			extraTimeAgainst: null,
			penaltiesFor: null,
			penaltiesAgainst: null,
		},
		externalSource: null,
		externalId: null,
	},
};

const names = ["Ana", "Rui", "Marta", "João", "Inês", "Pedro", "Sofia"];
const callUp: CallUp = {
	eventId: "g1",
	version: 0,
	maxPlayers: 14,
	meetingTime: null,
	meetingPlace: null,
	kit: null,
	notes: null,
	players: names.map((name, i) => ({
		athleteId: `p${i + 1}`,
		name,
		jerseyNumber: i + 1,
		position: null,
		birthYear: 2013,
		guest: false,
		called: true,
		injured: false,
	})),
};

const free = { heldByYou: false, holderName: null, takenAt: null, available: true };
const mine = {
	heldByYou: true,
	holderName: null,
	takenAt: "2026-10-17T09:00:00Z",
	available: false,
};

let server: LiveEvent[] = [];
let lock = free;

function show(context: Partial<GameOutletContext> = {}) {
	render(
		<MemoryRouter>
			<TeamProvider
				value={{ teamId: "t1", teamName: "Iniciados A", sport: "Futsal", level: "Iniciados" }}
			>
				<Routes>
					<Route
						element={
							<OutletProvider
								context={{ event: game, reload: async () => undefined, ...context }}
							/>
						}
					>
						<Route index element={<LiveGamePage />} />
					</Route>
				</Routes>
			</TeamProvider>
		</MemoryRouter>,
	);
}

import { Outlet } from "react-router";

function OutletProvider({ context }: { context: GameOutletContext }) {
	return <Outlet context={context} />;
}

beforeEach(() => {
	server = [];
	lock = free;
	queue.store = new MemoryPendingStore();
	for (const group of [live, games]) for (const fn of Object.values(group)) fn.mockReset();
	games.fetchCallUp.mockResolvedValue(callUp);
	live.fetchLive.mockImplementation(() => Promise.resolve({ events: [...server], lock }));
	live.takeLock.mockImplementation(() => {
		lock = mine;
		return Promise.resolve(mine);
	});
	live.heartbeat.mockImplementation(() => Promise.resolve(lock));
	live.releaseLock.mockResolvedValue(undefined);
	live.sendEvents.mockImplementation((_t: string, _g: string, _d: string, lines: LiveEvent[]) => {
		server = [...server, ...lines];
		return Promise.resolve([]);
	});
	live.correctEvent.mockImplementation((_t: string, _g: string, _d: string, line: LiveEvent) => {
		server = server.map((e) => (e.id === line.id ? line : e));
		return Promise.resolve(undefined);
	});
	live.resetLog.mockImplementation(() => {
		server = [];
		return Promise.resolve(undefined);
	});
});
afterEach(cleanup);

const take = async () =>
	userEvent.click(await screen.findByRole("button", { name: "Começar a registar" }));

async function startGame() {
	show();
	await take();
	for (const label of ["1 · Ana", "2 · Rui", "3 · Marta", "4 · João", "5 · Inês"]) {
		await userEvent.click(await screen.findByRole("button", { name: label }));
	}
	await userEvent.click(screen.getByRole("button", { name: "Confirmar titulares" }));
	await keeperIs("1 · Ana");
	await userEvent.click(await screen.findByRole("button", { name: "Iniciar jogo" }));
}

/** None of the squad plays in goal on their record, so the five ask who does. */
async function keeperIs(label: string) {
	const dialog = await screen.findByRole("dialog");
	await userEvent.click(within(dialog).getByRole("button", { name: label }));
}

describe("LiveGamePage", () => {
	it("asks to start recording, and takes the lock for this device", async () => {
		show();
		expect(await screen.findByText("Registar este jogo?")).toBeInTheDocument();
		await take();
		expect(live.takeLock).toHaveBeenCalledWith("t1", "g1", expect.any(String), false);
		await waitFor(() => expect(screen.queryByText("Registar este jogo?")).not.toBeInTheDocument());
	});

	it("tells who is recording and offers to take over", async () => {
		lock = {
			heldByYou: false,
			holderName: "Rita Costa",
			takenAt: "2026-10-17T09:00:00Z",
			available: false,
		};
		show();
		expect(await screen.findByText("Rita Costa está a registar este jogo.")).toBeInTheDocument();
		await userEvent.click(screen.getByRole("button", { name: "Assumir registo" }));
		expect(live.takeLock).toHaveBeenCalledWith("t1", "g1", expect.any(String), true);
	});

	it("takes the recorder when the five are confirmed on a device that was only viewing", async () => {
		show();
		for (const label of ["1 · Ana", "2 · Rui", "3 · Marta", "4 · João", "5 · Inês"]) {
			await userEvent.click(await screen.findByRole("button", { name: label }));
		}
		await userEvent.click(screen.getByRole("button", { name: "Confirmar titulares" }));
		await keeperIs("2 · Rui");
		expect(live.takeLock).toHaveBeenCalledWith("t1", "g1", expect.any(String), false);
		await waitFor(() =>
			expect(server.filter((e) => e.type === "STARTER")[0]?.athleteId).toBe("p2"),
		);
	});

	it("asks for five starters first, then starts the game", async () => {
		show();
		await take();
		expect(await screen.findByText("Quem começa?")).toBeInTheDocument();
		expect(screen.getByRole("button", { name: "Confirmar titulares" })).toBeDisabled();
	});

	it("records the starters and the kickoff", async () => {
		await startGame();
		await waitFor(() => expect(server.some((e) => e.type === "KICKOFF")).toBe(true));
		expect(
			server
				.filter((e) => e.type === "STARTER")
				.map((e) => e.athleteId)
				.sort(),
		).toEqual(["p1", "p2", "p3", "p4", "p5"]);
		expect(screen.getByRole("button", { name: "Pausa" })).toBeInTheDocument();
	});

	it("records our goal with its scorer, and the origin can wait for half-time", async () => {
		await startGame();
		await userEvent.click(screen.getByRole("button", { name: "Golo nosso" }));
		await userEvent.click(
			within(screen.getByRole("dialog")).getByRole("button", { name: "2 · Rui" }),
		);
		await userEvent.click(screen.getByRole("button", { name: "Depois" }));
		await waitFor(() => expect(server.some((e) => e.type === "GOAL")).toBe(true));
		expect(server.find((e) => e.type === "GOAL")).toMatchObject({
			team: "US",
			outcome: null,
			athleteId: "p2",
			half: 1,
		});
		expect(screen.getByRole("img", { name: "1 - 0" })).toBeInTheDocument();
	});

	it("marks the first starter as goalkeeper", async () => {
		await startGame();
		expect(server.find((e) => e.type === "STARTER" && e.details?.goalkeeper)).toBeTruthy();
	});

	it("substitutes by tapping the bench, then who goes off", async () => {
		await startGame();
		await userEvent.click(screen.getByRole("button", { name: /Pedro/ }));
		expect(screen.getByText("Entram: 6 Pedro")).toBeInTheDocument();
		await userEvent.click(screen.getByRole("button", { name: /Rui/ }));
		await waitFor(() => expect(server.some((e) => e.type === "SUBSTITUTION")).toBe(true));
		expect(server.find((e) => e.type === "SUBSTITUTION")).toMatchObject({
			athleteId: "p2",
			athleteInId: "p6",
		});
	});

	it("makes several substitutions at once, and asks who goes in goal when the keeper leaves", async () => {
		await startGame();
		const bench = screen.getByRole("region", { name: "Banco" });
		const court = screen.getByRole("region", { name: "Em campo" });
		await userEvent.click(within(bench).getAllByRole("button")[0] as HTMLElement);
		await userEvent.click(within(bench).getAllByRole("button")[1] as HTMLElement);
		await userEvent.click(within(court).getByRole("button", { name: /Ana/ }));
		const confirm = screen.getByRole("button", { name: "Confirmar substituições" });
		expect(confirm).toBeDisabled();
		await userEvent.click(within(court).getByRole("button", { name: /Rui/ }));
		await userEvent.click(confirm);
		const sheet = await screen.findByRole("dialog");
		expect(sheet).toHaveTextContent("Quem joga à baliza neste jogo?");
		await userEvent.click(within(sheet).getAllByRole("button")[1] as HTMLElement);
		await waitFor(() => expect(server.filter((e) => e.type === "SUBSTITUTION")).toHaveLength(2));
		const subs = server.filter((e) => e.type === "SUBSTITUTION");
		expect(subs.map((e) => e.athleteId)).toEqual(["p1", "p2"]);
		expect(subs[1]?.details).toEqual({ goalkeeper: true });
	});

	it("changes the five before kickoff without logging a substitution", async () => {
		show();
		await take();
		for (const label of ["1 · Ana", "2 · Rui", "3 · Marta", "4 · João", "5 · Inês"]) {
			await userEvent.click(await screen.findByRole("button", { name: label }));
		}
		await userEvent.click(screen.getByRole("button", { name: "Confirmar titulares" }));
		await keeperIs("1 · Ana");
		const bench = await screen.findByRole("region", { name: "Banco" });
		await userEvent.click(within(bench).getByRole("button", { name: /Pedro/ }));
		await userEvent.click(
			within(screen.getByRole("region", { name: "Em campo" })).getByRole("button", { name: /Rui/ }),
		);
		await waitFor(() =>
			expect(server.filter((e) => e.type === "STARTER").map((e) => e.athleteId)).toContain("p6"),
		);
		expect(server.some((e) => e.type === "SUBSTITUTION")).toBe(false);
		expect(server.filter((e) => e.type === "STARTER").map((e) => e.athleteId)).not.toContain("p2");
	});

	it("starts the game again after a confirmation, keeping a copy on this device", async () => {
		await startGame();
		await waitFor(() => expect(server.some((e) => e.type === "KICKOFF")).toBe(true));
		await userEvent.click(screen.getByRole("button", { name: "Reiniciar jogo" }));
		const dialog = await screen.findByRole("dialog");
		expect(dialog).toHaveTextContent("Não dá para desfazer");
		await userEvent.click(within(dialog).getByRole("button", { name: "Reiniciar jogo" }));
		expect(live.resetLog).toHaveBeenCalledWith("t1", "g1", expect.any(String));
		expect(await screen.findByText("Quem começa?")).toBeInTheDocument();
		expect(await queue.store?.loadArchives("g1")).toHaveLength(1);
	});

	it("blocks a second timeout for a team in the same half", async () => {
		await startGame();
		for (let i = 0; i < 2; i++) {
			await userEvent.click(screen.getByRole("button", { name: "Timeout" }));
			await userEvent.click(
				within(screen.getByRole("dialog")).getByRole("button", { name: "ADCCA" }),
			);
		}
		expect(screen.getByText("ADCCA já pediu o timeout desta parte.")).toBeInTheDocument();
		expect(server.filter((e) => e.type === "TIMEOUT")).toHaveLength(1);
	});

	it("stops the clock for a timeout, shows its minute, and plays on with Retomar", async () => {
		await startGame();
		await userEvent.click(screen.getByRole("button", { name: "Timeout" }));
		await userEvent.click(
			within(screen.getByRole("dialog")).getByRole("button", { name: "Académico" }),
		);
		await waitFor(() => expect(server.slice(-2).map((e) => e.type)).toEqual(["TIMEOUT", "PAUSE"]));
		const banner = await screen.findByRole("region", { name: "Desconto de tempo: Académico" });
		await userEvent.click(within(banner).getByRole("button", { name: "Retomar" }));
		await waitFor(() => expect(server.at(-1)?.type).toBe("RESUME"));
		await waitFor(() =>
			expect(screen.queryByRole("region", { name: /Desconto de tempo/ })).toBeNull(),
		);
	});

	it("counts no second-half minutes while the first half is played", async () => {
		await startGame();
		const court = screen.getByRole("region", { name: "Em campo" });
		expect(within(court).getByRole("button", { name: /Ana/ })).toHaveTextContent(/Total 00:0\d/);
	});

	it("asks who comes back once our penalty is over", async () => {
		await startGame();
		await userEvent.click(screen.getByRole("button", { name: "Cartão" }));
		await userEvent.click(screen.getByRole("button", { name: "ADCCA" }));
		await userEvent.click(screen.getByRole("button", { name: "Cartão vermelho" }));
		await userEvent.click(screen.getByRole("button", { name: "3 · Marta" }));
		await waitFor(() => expect(server.some((e) => e.type === "RED")).toBe(true));
		// The opponent scores: our penalty ends and the coach chooses who returns.
		await userEvent.click(screen.getByRole("button", { name: "Golo deles" }));
		await userEvent.click(screen.getByRole("button", { name: "Transição" }));
		expect(await screen.findByText("Quem volta ao campo?")).toBeInTheDocument();
		await userEvent.click(
			within(screen.getByRole("dialog")).getByRole("button", { name: "6 · Pedro" }),
		);
		await waitFor(() => expect(server.some((e) => e.type === "RETURN")).toBe(true));
		expect(server.find((e) => e.type === "RETURN")?.athleteId).toBe("p6");
	});

	it("shows the game's statistics", async () => {
		await startGame();
		await userEvent.click(screen.getByRole("button", { name: "Estatísticas" }));
		expect((await screen.findAllByRole("table")).length).toBeGreaterThan(0);
		expect(screen.getAllByText("Golos").length).toBeGreaterThan(0);
	});

	it("keeps the session open and the screen on while recording, and lets go after", async () => {
		const release = vi.fn().mockResolvedValue(undefined);
		const request = vi.fn().mockResolvedValue({ addEventListener: vi.fn(), release });
		Object.defineProperty(navigator, "wakeLock", { configurable: true, value: { request } });
		show();
		expect(await screen.findByText("Registar este jogo?")).toBeInTheDocument();
		expect(localStorage.getItem(GAME_HOLD_KEY)).toBeNull();

		await take();
		await waitFor(() => expect(request).toHaveBeenCalledWith("screen"));
		expect(localStorage.getItem(GAME_HOLD_KEY)).not.toBeNull();

		cleanup();
		await waitFor(() => expect(release).toHaveBeenCalled());
		expect(localStorage.getItem(GAME_HOLD_KEY)).toBeNull();
		expect(live.releaseLock).toHaveBeenCalled();
		Reflect.deleteProperty(navigator, "wakeLock");
	});

	it("opens with no network from what was saved, and says the game is safe here", async () => {
		await queue.store?.saveSnapshot({
			gameId: "g1",
			teamId: "t1",
			teamName: "Iniciados A",
			sport: "Futsal",
			level: "Iniciados",
			event: game,
			players: names.slice(0, 5).map((name, i) => ({
				id: `p${i + 1}`,
				name,
				jerseyNumber: i + 1,
			})),
			savedAt: "2026-10-16T20:00:00Z",
		});
		live.fetchLive.mockRejectedValue(new TypeError("Failed to fetch"));
		games.fetchCallUp.mockRejectedValue(new TypeError("Failed to fetch"));
		show();
		expect(await screen.findByText(/O jogo está guardado neste aparelho/)).toBeInTheDocument();
		expect(await screen.findByRole("button", { name: "1 · Ana" })).toBeInTheDocument();
	});

	it("asks which log counts when another device recorded the game too", async () => {
		await queue.store?.saveDevice("g1", { known: [], recording: true });
		const mineLine = {
			id: "l1",
			half: 1 as const,
			second: 10,
			seq: 1,
			team: "US" as const,
			type: "FOUL" as const,
			outcome: null,
			athleteId: null,
			athleteInId: null,
			recordedAt: "2026-10-17T09:05:00Z",
		};
		await queue.store?.add("g1", mineLine);
		server = [{ ...mineLine, id: "l2", recordedAt: "2026-10-17T09:06:00Z" }];
		lock = { ...free, holderName: "Rui S." };
		show();
		expect(await screen.findByText("Que registo fica como oficial?")).toBeInTheDocument();
		await userEvent.click(screen.getByRole("button", { name: /Aparelho de Rui S\./ }));
		expect(await screen.findByText("Registos guardados neste aparelho")).toBeInTheDocument();
		expect(screen.queryByText("Que registo fica como oficial?")).not.toBeInTheDocument();
		expect(live.sendEvents).not.toHaveBeenCalled();
	});

	it("says what is missing when nobody is called up", async () => {
		games.fetchCallUp.mockResolvedValue({
			...callUp,
			players: callUp.players.map((p) => ({ ...p, called: false })),
		});
		show();
		await take();
		expect(
			await screen.findByText("Ainda não há convocados. Faça a convocatória primeiro."),
		).toBeInTheDocument();
	});

	it("stops the clock at full time and asks to end the game", async () => {
		// The second half started long ago, so its clock is already past the end.
		server = [
			...starters("p1", "p2", "p3", "p4", "p5"),
			ev({ type: "KICKOFF" }),
			ev({ type: "END_HALF", second: 1500 }),
			ev({ type: "KICKOFF", half: 2 }),
		];
		lock = mine;
		show();
		const dialog = await screen.findByRole("dialog", { name: "Terminar o jogo?" });
		await waitFor(() =>
			expect(server.at(-1)).toMatchObject({ type: "PAUSE", half: 2, second: 1500 }),
		);
		await userEvent.click(within(dialog).getByRole("button", { name: "Terminar jogo" }));
		await waitFor(() => expect(server.at(-1)?.type).toBe("FINISH"));
	});

	it("leaves the game running when the coach is not ready to end it", async () => {
		server = [
			...starters("p1", "p2", "p3", "p4", "p5"),
			ev({ type: "KICKOFF" }),
			ev({ type: "END_HALF", second: 1500 }),
			ev({ type: "KICKOFF", half: 2 }),
		];
		lock = mine;
		show();
		const dialog = await screen.findByRole("dialog", { name: "Terminar o jogo?" });
		await userEvent.click(within(dialog).getByRole("button", { name: "Ainda não" }));
		await waitFor(() =>
			expect(screen.queryByRole("dialog", { name: "Terminar o jogo?" })).toBeNull(),
		);
		expect(server.some((e) => e.type === "FINISH")).toBe(false);
	});
});
