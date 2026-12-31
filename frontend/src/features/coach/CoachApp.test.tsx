import { cleanup, render, screen } from "@testing-library/react";
import { MemoryRouter, Route, Routes } from "react-router";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { CoachApp } from "./CoachApp";

const api = vi.hoisted(() => ({ fetchMyProfile: vi.fn() }));

vi.mock("@/api/coachProfile", () => api);
vi.mock("@/auth/AuthContext", () => ({
	useAuth: () => ({
		user: { name: "Rui", email: "rui@adcca.pt", isAdmin: false, isCoach: true },
		logout: vi.fn(),
	}),
}));

// The pages are tested on their own; here only the routing and the gate matter.
vi.mock("@/features/admin/activities/ActivitiesPage", () => ({
	ActivitiesPage: () => <p>página atividades</p>,
}));
vi.mock("@/features/admin/activities/ActivityDetailPage", () => ({
	ActivityDetailPage: () => <p>página atividade</p>,
}));
vi.mock("@/features/admin/athletes/AthleteDetailPage", () => ({
	AthleteDetailPage: () => <p>página atleta</p>,
}));
vi.mock("@/features/admin/athletes/AthletesPage", () => ({
	AthletesPage: () => <p>página atletas</p>,
}));
vi.mock("@/features/admin/parents/ParentDetailPage", () => ({
	ParentDetailPage: () => <p>página ee</p>,
}));
vi.mock("@/features/admin/parents/ParentsPage", () => ({ ParentsPage: () => <p>página ees</p> }));
vi.mock("@/features/admin/schedules/SchedulesPage", () => ({
	AdminSchedulesPage: () => <p>página horários</p>,
}));
vi.mock("@/features/coach/layout/CoachDashboard", () => ({
	CoachDashboard: () => <p>página início</p>,
}));
vi.mock("@/features/coach/teams/MinhasEquipasPage", () => ({
	MinhasEquipasPage: () => <p>página equipas</p>,
}));
vi.mock("@/features/coach/teams/PlantelPage", () => ({ PlantelPage: () => <p>página plantel</p> }));
vi.mock("@/features/coach/teams/PlansLayout", async () => {
	const { Navigate, Outlet } = await import("react-router");
	return {
		PlansLayout: () => <Outlet />,
		PlansIndex: () => <Navigate to="microciclo" replace />,
	};
});
vi.mock("@/features/coach/teams/PlanViews", () => ({
	MacrocicloPage: () => <p>página macrociclo</p>,
	MesocicloPage: () => <p>página mesociclo</p>,
	MicrocicloPage: () => <p>página microciclo</p>,
}));
vi.mock("@/features/coach/teams/TeamDetailLayout", async () => {
	const { Outlet } = await import("react-router");
	const { TeamProvider } = await import("@/features/coach/teams/TeamContext");
	return {
		TeamDetailLayout: () => (
			<TeamProvider value={{ teamId: "t1", teamName: "Equipa", sport: "Futsal", level: "Sub-10" }}>
				<Outlet />
			</TeamProvider>
		),
	};
});
vi.mock("@/features/coach/profile/WelcomePage", () => ({
	WelcomePage: () => <p>página boas-vindas</p>,
}));
vi.mock("@/features/coach/profile/CoachProfilePage", () => ({
	CoachProfilePage: () => <p>página perfil</p>,
}));

function open(path: string) {
	return render(
		<MemoryRouter initialEntries={[path]}>
			<Routes>
				{/* As in App: the coach panel is mounted under /treinador. */}
				<Route path="treinador/*" element={<CoachApp />} />
			</Routes>
		</MemoryRouter>,
	);
}

beforeEach(() => {
	api.fetchMyProfile.mockReset().mockResolvedValue({ id: "c1", profileComplete: true });
});

afterEach(() => {
	cleanup();
});

describe("CoachApp", () => {
	it.each([
		["/treinador", "página início"],
		["/treinador/atletas", "página atletas"],
		["/treinador/equipas", "página equipas"],
		["/treinador/equipas/t1/plantel", "página plantel"],
		["/treinador/horarios", "página horários"],
		["/treinador/perfil", "página perfil"],
	])("shows %s to a coach whose profile is complete", async (path, text) => {
		open(path);

		expect(await screen.findByText(text)).toBeInTheDocument();
	});

	it.each(["/treinador/nao-existe", "/treinador/equipas/t1/nao-existe"])(
		"sends %s, which no page answers to, to the start",
		async (path) => {
			open(path);

			expect(await screen.findByText("página início")).toBeInTheDocument();
		},
	);

	it("opens the team's microciclo when only the team is given", async () => {
		open("/treinador/equipas/t1");

		expect(await screen.findByText("página microciclo")).toBeInTheDocument();
	});

	it.each(["/treinador", "/treinador/equipas", "/treinador/perfil"])(
		"sends a coach with an unfinished profile from %s to the welcome steps",
		async (path) => {
			api.fetchMyProfile.mockResolvedValue({ id: "c1", profileComplete: false });

			open(path);

			expect(await screen.findByText("página boas-vindas")).toBeInTheDocument();
		},
	);

	it("shows the welcome steps at their own address to a coach who has not finished", async () => {
		api.fetchMyProfile.mockResolvedValue({ id: "c1", profileComplete: false });

		open("/treinador/boas-vindas");

		expect(await screen.findByText("página boas-vindas")).toBeInTheDocument();
	});
});
