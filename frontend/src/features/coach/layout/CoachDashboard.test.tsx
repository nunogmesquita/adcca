import { cleanup, render, screen } from "@testing-library/react";
import { MemoryRouter } from "react-router";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import type { MyTeam } from "@/api/coachTeams";
import { CoachDashboard, distinctAthletes } from "./CoachDashboard";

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
vi.mock("@/api/coachSessions", () => sessionApi);
const profileState = vi.hoisted(() => ({ sports: [] as string[] }));
vi.mock("../profile/CoachProfileContext", () => ({
	useCoachProfile: () => ({ profile: { sports: profileState.sports } }),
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
	profileState.sports = [];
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
		expect(await screen.findByText("Está tudo em dia.")).toBeInTheDocument();
	});

	it("shows why the list could not be loaded", async () => {
		todoApi.fetchCoachTodos.mockRejectedValue(new Error("Sem ligação"));
		show();
		expect(await screen.findByText("Sem ligação")).toBeInTheDocument();
	});
});

describe("CoachDashboard", () => {
	it("greets the coach and counts teams and athletes", () => {
		teams.state.teams = [team("a", "Iniciados A", 12), team("b", "Juvenis B", 9)];

		show();

		expect(screen.getByRole("heading", { name: "Bem-vindo, Rui" })).toBeInTheDocument();
		const stats = screen
			.getAllByRole("link")
			.filter(
				(l) =>
					l.getAttribute("href")?.endsWith("equipas") ||
					l.getAttribute("href")?.endsWith("atletas"),
			);
		expect(stats.find((l) => l.textContent?.includes("Atletas"))).toHaveTextContent("21");
		expect(stats.find((l) => l.textContent?.startsWith("Equipas"))).toHaveTextContent("2");
	});

	it("opens each team with a real link, not a page reload", () => {
		teams.state.teams = [team("a", "Iniciados A", 12)];

		show();

		expect(screen.getByRole("link", { name: /Iniciados A/ })).toHaveAttribute(
			"href",
			"/treinador/equipas/a",
		);
	});

	it("says so when the coach has no team yet", () => {
		show();

		expect(screen.getByText("Não tem equipas atribuídas para esta época.")).toBeInTheDocument();
	});

	it("shows the failure and no numbers", () => {
		teams.state.error = "Sem ligação";

		show();

		expect(screen.getByRole("alert")).toHaveTextContent("Sem ligação");
		expect(screen.queryByText("Atletas")).toBeNull();
	});

	it("explains an account that is not linked to a coach", () => {
		teams.state.notACoach = true;

		show();

		expect(screen.getByRole("status")).toHaveTextContent("não está associada a um treinador");
		expect(screen.queryByText("Equipas")).toBeNull();
	});
});

describe("CoachDashboard for a simple sport", () => {
	it("starts from the coming trainings, each leading to its attendance", async () => {
		profileState.sports = ["Xadrez"];
		teams.state.teams = [team("a", "Xadrez A", 8)];
		sessionApi.fetchMySessions.mockResolvedValue([
			{
				eventId: "e9",
				teamId: "a",
				teamName: "Xadrez A",
				sport: "Xadrez",
				level: "Sub-10",
				title: null,
				startsAt: new Date().toISOString(),
				endsAt: new Date(Date.now() + 3600_000).toISOString(),
				location: "Sala 2",
				attendanceTaken: false,
			},
		]);

		show();

		expect(await screen.findByRole("heading", { name: "Treinos" })).toBeInTheDocument();
		expect(await screen.findByRole("link", { name: /Xadrez A.*Sala 2/ })).toHaveAttribute(
			"href",
			"/treinador/equipas/a/presencas/e9",
		);
	});

	it("does not ask for the coming trainings of a futsal coach", () => {
		profileState.sports = ["Futsal"];
		show();

		expect(sessionApi.fetchMySessions).not.toHaveBeenCalled();
		expect(screen.queryByRole("heading", { name: "Treinos" })).toBeNull();
	});
});

describe("distinctAthletes", () => {
	it("counts an athlete on two teams once", () => {
		expect(
			distinctAthletes([
				{ athleteCount: 2, athleteIds: ["a", "b"] },
				{ athleteCount: 2, athleteIds: ["b", "c"] },
			]),
		).toBe(3);
	});

	it("falls back to adding the counts when the server sends no ids", () => {
		expect(distinctAthletes([{ athleteCount: 2 }, { athleteCount: 3 }])).toBe(5);
	});
});
