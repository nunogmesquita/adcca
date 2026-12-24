import { cleanup, render, screen, waitFor, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { MemoryRouter, Outlet, Route, Routes } from "react-router";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import type { TeamEvent } from "@/api/coachCalendar";
import { ev } from "../live/liveFixtures";
import { liveStore } from "../live/liveQueue";
import type { GameOutletContext } from "./GameContext";
import { GameStatsPage } from "./GameStatsPage";
import { TeamProvider } from "./TeamContext";

// Data the screen loads on the side, not what these tests are about: it fails as it would offline.
vi.mock("@/api/coachReferencial", async (original) => ({
	...(await original<typeof import("@/api/coachReferencial")>()),
	fetchReferencial: vi.fn().mockRejectedValue(new Error("not under test")),
}));

const live = vi.hoisted(() => ({
	fetchLive: vi.fn(),
	correctEvent: vi.fn(),
	deleteEvent: vi.fn(),
}));
const games = vi.hoisted(() => ({ fetchCallUp: vi.fn() }));
const extras = vi.hoisted(() => ({
	fetchMedia: vi.fn(),
	addMedia: vi.fn(),
	removeMedia: vi.fn(),
	fetchStatOverrides: vi.fn().mockResolvedValue({}),
	saveStatOverrides: vi.fn(),
}));
vi.mock("@/api/coachGameExtras", () => extras);
vi.mock("@/api/coachLive", () => live);
vi.mock("@/api/coachGames", () => games);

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

const lock = { heldByYou: false, holderName: null, takenAt: null, available: true };
const callUp = {
	eventId: "g1",
	version: 0,
	maxPlayers: 14,
	meetingTime: null,
	meetingPlace: null,
	kit: null,
	notes: null,
	players: [
		{
			athleteId: "a",
			name: "Ana",
			jerseyNumber: 7,
			position: null,
			birthYear: 2013,
			guest: false,
			called: true,
			injured: false,
		},
	],
};

const goal = ev({
	type: "GOAL",
	team: "US",
	outcome: "JOGADA",
	athleteId: "a",
	half: 1,
	second: 100,
	seq: 3,
});
const kickoff = ev({ type: "KICKOFF" });
const end1 = ev({ type: "END_HALF", half: 1, second: 1500 });

function Shell({ context }: { context: GameOutletContext }) {
	return <Outlet context={context} />;
}

function show() {
	render(
		<MemoryRouter>
			<TeamProvider
				value={{ teamId: "t1", teamName: "Iniciados A", sport: "Futsal", level: "Iniciados" }}
			>
				<Routes>
					<Route element={<Shell context={{ event: game, reload: async () => undefined }} />}>
						<Route index element={<GameStatsPage />} />
					</Route>
				</Routes>
			</TeamProvider>
		</MemoryRouter>,
	);
}

beforeEach(() => {
	for (const group of [live, games, extras]) for (const fn of Object.values(group)) fn.mockReset();
	extras.fetchMedia.mockResolvedValue([]);
	extras.fetchStatOverrides.mockResolvedValue({});
	games.fetchCallUp.mockResolvedValue(callUp);
	live.fetchLive.mockResolvedValue({ events: [kickoff, goal, end1], lock });
});
afterEach(cleanup);

describe("GameStatsPage", () => {
	it("shows the score and the statistics of the recorded game", async () => {
		show();
		expect(await screen.findByText(/ADCCA 1 – 0 Académico/)).toBeInTheDocument();
		expect(screen.getAllByText("Golos").length).toBeGreaterThan(0);
		expect(screen.getByRole("region", { name: "Estatísticas por jogador" })).toBeInTheDocument();
	});

	it("says so when nothing was recorded", async () => {
		live.fetchLive.mockResolvedValue({ events: [], lock });
		show();
		expect(
			await screen.findByText("Ainda não há eventos registados neste jogo."),
		).toBeInTheDocument();
	});

	it("saves a correction and reloads the game", async () => {
		live.correctEvent.mockResolvedValue(undefined);
		show();
		await userEvent.click(await screen.findByText("Editar eventos um a um"));
		await userEvent.click(await screen.findByRole("button", { name: /Editar: 1.ª 1'40/ }));
		await userEvent.click(
			within(screen.getByRole("dialog")).getByRole("button", { name: "Guardar evento" }),
		);
		await waitFor(() =>
			expect(live.correctEvent).toHaveBeenCalledWith(
				"t1",
				"g1",
				expect.any(String),
				expect.objectContaining({ id: goal.id }),
			),
		);
		await waitFor(() => expect(live.fetchLive.mock.calls.length).toBeGreaterThan(1));
	});

	it("completes the goals with no origin from the origins table", async () => {
		live.correctEvent.mockResolvedValue(undefined);
		live.fetchLive.mockResolvedValue({
			events: [kickoff, { ...goal, outcome: null }, end1],
			lock,
		});
		show();
		await userEvent.click(await screen.findByRole("button", { name: /^Por registar/ }));
		const dialog = within(screen.getByRole("dialog"));
		await userEvent.selectOptions(
			dialog.getAllByRole("combobox")[0] as HTMLElement,
			"CONTRA_ATAQUE",
		);
		await userEvent.click(dialog.getByRole("button", { name: "Guardar golo" }));
		await waitFor(() =>
			expect(live.correctEvent).toHaveBeenCalledWith(
				"t1",
				"g1",
				expect.any(String),
				expect.objectContaining({ id: goal.id, outcome: "CONTRA_ATAQUE", athleteId: "a" }),
			),
		);
		await waitFor(() => expect(screen.queryByRole("dialog")).toBeNull());
	});

	it("removes a line after confirming, and the statistics follow", async () => {
		live.deleteEvent.mockResolvedValue(undefined);
		live.fetchLive
			.mockResolvedValueOnce({ events: [kickoff, goal, end1], lock })
			.mockResolvedValue({ events: [kickoff, end1], lock });
		show();
		await userEvent.click(await screen.findByText("Editar eventos um a um"));
		await userEvent.click(await screen.findByRole("button", { name: /Eliminar: 1.ª 1'40/ }));
		await userEvent.click(
			screen.getAllByRole("button", { name: "Eliminar" }).at(-1) as HTMLElement,
		);
		await waitFor(() =>
			expect(live.deleteEvent).toHaveBeenCalledWith("t1", "g1", expect.any(String), goal.id),
		);
		expect(await screen.findByText(/ADCCA 0 – 0 Académico/)).toBeInTheDocument();
	});

	it("keeps a correction on this device when there is no connection", async () => {
		live.deleteEvent.mockRejectedValue(new TypeError("Failed to fetch"));
		show();
		await userEvent.click(await screen.findByText("Editar eventos um a um"));
		await userEvent.click(await screen.findByRole("button", { name: /Eliminar: 1.ª 1'40/ }));
		live.fetchLive.mockRejectedValue(new TypeError("Failed to fetch"));
		await userEvent.click(
			screen.getAllByRole("button", { name: "Eliminar" }).at(-1) as HTMLElement,
		);
		expect(await screen.findByText(/Sem rede: as correções/)).toBeInTheDocument();
		expect(await screen.findByText(/ADCCA 0 – 0 Académico/)).toBeInTheDocument();
		expect(await liveStore().loadChanges("g1")).toEqual([{ kind: "delete", id: goal.id }]);
		await liveStore().removeChanges("g1", [goal.id]);
	});

	it("shows an error when the game can't be loaded", async () => {
		live.fetchLive.mockRejectedValue(new Error("Sem permissão"));
		show();
		expect(await screen.findByText("Sem permissão")).toBeInTheDocument();
	});

	it("shows each event's time in the game's video, with no video form of its own", async () => {
		extras.fetchMedia.mockResolvedValue([
			{ id: "m1", url: "https://youtu.be/x", label: "Jogo", kickoffOffsetSeconds: 95 },
		]);
		show();
		// A goal at 1:40 of the first half is at 95 + 100 = 195 s, 3:15, in the video.
		expect(await screen.findByText(/\[Vídeo 3:15\]/)).toBeInTheDocument();
		expect(screen.queryByRole("button", { name: "Adicionar ligação" })).toBeNull();
	});
});
