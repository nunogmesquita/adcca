import { cleanup, render, screen } from "@testing-library/react";
import { MemoryRouter } from "react-router";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import type { MyTeam } from "@/api/coachTeams";
import { CoachDashboard } from "./CoachDashboard";

const teams = vi.hoisted(() => ({
	profile: null as { licenseValidUntil: string | null } | null,
	state: { teams: [], loading: false, error: null, notACoach: false } as {
		teams: unknown[];
		loading: boolean;
		error: string | null;
		notACoach: boolean;
	},
}));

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
	teams.profile = null;
	teams.state = { teams: [], loading: false, error: null, notACoach: false };
});

afterEach(() => {
	cleanup();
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

	it("warns the coach when their licence has expired, with a way to update it", () => {
		teams.profile = { licenseValidUntil: "2020-01-01" };

		show();

		expect(screen.getByRole("alert")).toHaveTextContent(
			"A sua licença de treinador expirou a 01/01/2020.",
		);
		expect(screen.getByRole("link", { name: "Atualizar no perfil" })).toHaveAttribute(
			"href",
			"/treinador/perfil",
		);
	});

	it("warns, more gently, when the licence runs out within a month", () => {
		const soon = new Date();
		soon.setDate(soon.getDate() + 10);
		teams.profile = { licenseValidUntil: soon.toISOString().slice(0, 10) };

		show();

		expect(screen.getByRole("status")).toHaveTextContent("A sua licença de treinador é válida até");
	});

	it("says nothing about a licence that is fine or not recorded", () => {
		teams.profile = { licenseValidUntil: "2999-01-01" };
		show();
		expect(screen.queryByText(/licença/)).toBeNull();
		cleanup();

		teams.profile = { licenseValidUntil: null };
		show();
		expect(screen.queryByText(/licença/)).toBeNull();
	});
});
