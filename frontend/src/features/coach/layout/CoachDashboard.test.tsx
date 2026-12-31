import { cleanup, render, screen } from "@testing-library/react";
import { MemoryRouter } from "react-router";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import type { MyTeam } from "@/api/coachTeams";
import { liveStore } from "../live/liveQueue";
import type { GameSnapshot } from "../live/liveSnapshot";
import { CoachDashboard } from "./CoachDashboard";

const teams = vi.hoisted(() => ({
	state: { teams: [], loading: false, error: null, notACoach: false } as {
		teams: unknown[];
		loading: boolean;
		error: string | null;
		notACoach: boolean;
	},
}));

const todoApi = vi.hoisted(() => ({ fetchCoachTodos: vi.fn() }));
vi.mock("@/api/coachPhysical", () => todoApi);
const sessionApi = vi.hoisted(() => ({ fetchMySessions: vi.fn() }));
const gamesApi = vi.hoisted(() => ({ fetchGamesOverview: vi.fn() }));
vi.mock("@/api/coachDashboard", () => gamesApi);
vi.mock("@/api/coachSessions", () => sessionApi);
const profileState = vi.hoisted(() => ({ sports: [] as string[], loaded: true }));
vi.mock("../profile/CoachProfileContext", () => ({
	useCoachProfile: () => ({
		profile: profileState.loaded ? { sports: profileState.sports } : null,
	}),
}));
vi.mock("@/auth/AuthContext", () => ({
	useAuth: () => ({ user: { name: "Rui", isAdmin: false } }),
}));
vi.mock("../hooks/useActiveSeasonTeams", () => ({ useActiveSeasonTeams: () => teams.state }));

function team(id: string, name: string, athleteCount: number): MyTeam {
	return {
		id,
		name,
		sport: "Futsal",
		level: "Iniciados",
		athleteCount,
		schedule: [],
		competitionSummary: null,
	};
}

function show() {
	render(
		// Without a festivity, so the festive greeting's own status note doesn't join the page in
		// December or around Easter.
		<MemoryRouter initialEntries={["/?festa=nenhuma"]}>
			<CoachDashboard />
		</MemoryRouter>,
	);
}

beforeEach(() => {
	todoApi.fetchCoachTodos.mockReset();
	todoApi.fetchCoachTodos.mockResolvedValue([]);
	sessionApi.fetchMySessions.mockReset();
	sessionApi.fetchMySessions.mockResolvedValue([]);
	gamesApi.fetchGamesOverview.mockReset();
	gamesApi.fetchGamesOverview.mockResolvedValue([]);
	profileState.sports = [];
	profileState.loaded = true;
	teams.state = { teams: [], loading: false, error: null, notACoach: false };
});

afterEach(() => {
	cleanup();
});

describe("CoachDashboard to-dos", () => {
	it("lists what needs doing, each leading to where it is done", async () => {
		todoApi.fetchCoachTodos.mockResolvedValue([
			{
				type: "ATTENDANCE_MISSING",
				teamId: "t1",
				teamName: "Iniciados A",
				eventId: "e1",
				athleteId: null,
				athleteName: null,
				date: "2026-10-13",
				detail: null,
			},
		]);
		show();
		expect(
			await screen.findByRole("link", {
				name: /Falta registar as presenças do treino de 13\/10\/2026/,
			}),
		).toHaveAttribute("href", "/treinador/equipas/t1/presencas/e1");
	});

	it("says all is well when there is nothing to do", async () => {
		show();
		expect(await screen.findByText("Tudo em dia.")).toBeInTheDocument();
	});

	it("shows why the list could not be loaded", async () => {
		todoApi.fetchCoachTodos.mockRejectedValue(new Error("Sem ligação"));
		show();
		expect(await screen.findByText("Sem ligação")).toBeInTheDocument();
	});
});

describe("CoachDashboard", () => {
	it("greets the coach with each team's games, and no counting cards", async () => {
		teams.state.teams = [team("a", "Iniciados A", 12), team("b", "Juvenis B", 9)];
		gamesApi.fetchGamesOverview.mockResolvedValue([
			{
				teamId: "a",
				teamName: "Iniciados A",
				sport: "Futsal",
				last: null,
				next: {
					eventId: "g2",
					startsAt: "2026-12-27T17:00:00Z",
					opponent: "CR Candoso",
					homeAway: "AWAY",
					competition: null,
					round: null,
					venue: null,
					calledUp: 0,
				},
			},
		]);

		show();

		expect(screen.getByRole("heading", { name: "Bem-vindo, Rui" })).toBeInTheDocument();
		expect(await screen.findByText("CR Candoso vs ADCCA")).toBeInTheDocument();
		expect(screen.queryByText("Atletas nas equipas")).toBeNull();
		expect(screen.getByRole("heading", { name: "Esta semana" })).toBeInTheDocument();
		expect(screen.getByRole("heading", { name: "Alertas" })).toBeInTheDocument();
	});

	it("leaves the list of teams to the menu", () => {
		teams.state.teams = [team("a", "Iniciados A", 12)];

		show();

		expect(screen.queryByText("Minhas Equipas")).toBeNull();
		expect(screen.queryByRole("link", { name: /Iniciados A/ })).toBeNull();
	});

	it("says so when the coach has no team yet", () => {
		show();

		expect(screen.getByText("Não tem equipas atribuídas para esta época.")).toBeInTheDocument();
	});

	it("shows the failure and no numbers", () => {
		teams.state.error = "Sem ligação";

		show();

		expect(screen.getByRole("alert")).toHaveTextContent("Sem ligação");
		expect(screen.queryByText("Esta semana")).toBeNull();
	});

	it("explains an account that is not linked to a coach", () => {
		teams.state.notACoach = true;

		show();

		expect(screen.getByRole("status")).toHaveTextContent("não está associada a um treinador");
		expect(screen.queryByText("Equipas")).toBeNull();
	});
});

describe("CoachDashboard's week", () => {
	it("lists the coming trainings, each leading to its attendance", async () => {
		profileState.sports = ["Xadrez"];
		teams.state.teams = [team("a", "Xadrez A", 8)];
		sessionApi.fetchMySessions.mockResolvedValue([
			{
				eventId: "e9",
				teamId: "a",
				teamName: "Xadrez A",
				sport: "Xadrez",
				level: "Sub-10",
				type: "TRAINING",
				title: null,
				startsAt: new Date().toISOString(),
				endsAt: new Date(Date.now() + 3600_000).toISOString(),
				location: "Sala 2",
				attendanceTaken: false,
				game: null,
			},
		]);

		show();

		expect(await screen.findByRole("link", { name: /Xadrez A.*Sala 2/ })).toHaveAttribute(
			"href",
			"/treinador/equipas/a/presencas/e9",
		);
	});
});

describe("CoachDashboard with no network", () => {
	it("leads to the games saved on this device, though the coach's profile cannot load", async () => {
		profileState.loaded = false;
		teams.state.error = "Sem ligação";
		await liveStore().saveSnapshot({
			gameId: "g1",
			teamId: "a",
			event: {
				startsAt: "2099-11-07T11:00:00Z",
				endsAt: "2099-11-07T12:30:00Z",
				game: { homeAway: "AWAY", opponent: "GD Vilar" },
			},
		} as GameSnapshot);

		show();

		expect(await screen.findByRole("link", { name: /GD Vilar x ADCCA/ })).toHaveAttribute(
			"href",
			"/treinador/equipas/a/jogos/g1/ao-vivo",
		);
	});
});
