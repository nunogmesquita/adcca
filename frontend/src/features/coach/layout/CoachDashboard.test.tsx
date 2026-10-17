import { cleanup, render, screen } from "@testing-library/react";
import { MemoryRouter } from "react-router";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import type { MyTeam } from "@/api/coachTeams";
import { CoachDashboard } from "./CoachDashboard";

const teams = vi.hoisted(() => ({
	profile: null as { tptdValidUntil: string | null; uefaValidUntil: string | null } | null,
	state: { teams: [], loading: false, error: null, notACoach: false } as {
		teams: unknown[];
		loading: boolean;
		error: string | null;
		notACoach: boolean;
	},
}));

const todoApi = vi.hoisted(() => ({ fetchCoachTodos: vi.fn() }));
vi.mock("@/api/coachPhysical", () => todoApi);
vi.mock("@/auth/AuthContext", () => ({
	useAuth: () => ({ user: { name: "Rui", isAdmin: false } }),
}));
vi.mock("../hooks/useActiveSeasonTeams", () => ({ useActiveSeasonTeams: () => teams.state }));
vi.mock("../profile/CoachProfileContext", () => ({
	useCoachProfile: () => ({ profile: teams.profile }),
}));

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
		<MemoryRouter>
			<CoachDashboard />
		</MemoryRouter>,
	);
}

beforeEach(() => {
	todoApi.fetchCoachTodos.mockReset();
	todoApi.fetchCoachTodos.mockResolvedValue([]);
	teams.profile = null;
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

	it("warns the coach when a licence has expired, naming it, with a way to update it", () => {
		teams.profile = { tptdValidUntil: "2020-01-01", uefaValidUntil: null };

		show();

		expect(screen.getByRole("alert")).toHaveTextContent("A sua licença TPTD expirou a 01/01/2020.");
		expect(screen.getByRole("link", { name: "Atualizar no perfil" })).toHaveAttribute(
			"href",
			"/treinador/perfil",
		);
	});

	it("warns, more gently, when a licence runs out within a month", () => {
		const soon = new Date();
		soon.setDate(soon.getDate() + 10);
		teams.profile = { tptdValidUntil: null, uefaValidUntil: soon.toISOString().slice(0, 10) };

		show();

		expect(screen.getByRole("status")).toHaveTextContent("A sua licença UEFA é válida até");
	});

	it("has one notice for each licence that needs attention", () => {
		const soon = new Date();
		soon.setDate(soon.getDate() + 5);
		teams.profile = {
			tptdValidUntil: "2020-01-01",
			uefaValidUntil: soon.toISOString().slice(0, 10),
		};

		show();

		expect(screen.getByRole("alert")).toHaveTextContent("TPTD");
		expect(screen.getByRole("status")).toHaveTextContent("UEFA");
	});

	it("says nothing about licences that are fine or not recorded", () => {
		teams.profile = { tptdValidUntil: "2999-01-01", uefaValidUntil: "2999-01-01" };
		show();
		expect(screen.queryByText(/licença/)).toBeNull();
		cleanup();

		teams.profile = { tptdValidUntil: null, uefaValidUntil: null };
		show();
		expect(screen.queryByText(/licença/)).toBeNull();
	});
});
