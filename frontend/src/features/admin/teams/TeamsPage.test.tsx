import { cleanup, render, screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import type React from "react";
import { MemoryRouter } from "react-router";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
// Import after mocks
import { fetchSports } from "@/api/activities";
import { ActiveSeasonProvider } from "@/contexts/ActiveSeasonContext";
import { TeamsPage } from "./TeamsPage";

let capturedOnDragEnd: ((event: unknown) => void) | null = null;

vi.mock("@dnd-kit/core", async (importOriginal) => {
	const actual = await importOriginal<typeof import("@dnd-kit/core")>();
	return {
		...actual,
		DndContext: ({
			children,
			onDragEnd,
		}: {
			children: React.ReactNode;
			onDragEnd: (e: unknown) => void;
		}) => {
			capturedOnDragEnd = onDragEnd;
			return <>{children}</>;
		},
	};
});

vi.mock("@/api/activities", () => ({
	fetchAdminActivities: vi.fn().mockResolvedValue([
		{
			id: "act-1",
			sport: "Futsal",
			level: "Benjamins",
			season: "2026/2027",
			schedule: [],
			coach: "Ricardo Pinto",
			price: 28,
			location: "Pavilhão",
			program: "Regular",
			birthYears: [2016, 2017],
			schoolYears: [],
			startDate: null,
			note: null,
			insuranceFee: null,
			annualEnrollmentFee: null,
			enrolledAthleteCount: 0,
		},
		{
			id: "act-2",
			sport: "Futsal",
			level: "Petizes",
			season: "2026/2027",
			schedule: [],
			coach: null,
			price: 25,
			location: "Pavilhão",
			program: "Regular",
			birthYears: [2018, 2019],
			schoolYears: [],
			startDate: null,
			note: null,
			insuranceFee: null,
			annualEnrollmentFee: null,
			enrolledAthleteCount: 0,
		},
	]),
	fetchSports: vi.fn().mockResolvedValue(["Futsal", "Voleibol", "Xadrez"]),
	fetchLocations: vi.fn().mockResolvedValue(["Pavilhão", "Ginásio Pequeno"]),
	fetchPrograms: vi.fn().mockResolvedValue(["Regular", "Hoopi"]),
}));
vi.mock("@/api/coaches", () => ({
	fetchCoaches: vi.fn().mockResolvedValue([
		{
			id: "coach-1",
			name: "Ricardo Pinto",
			birthDate: null,
			sports: ["Futsal"],
			phone: null,
			email: null,
			nif: null,
			cc: null,
		},
	]),
}));

vi.mock("@/api/teams", () => ({
	fetchTeams: vi.fn().mockResolvedValue([
		{
			id: "team-1",
			name: "Equipa A",
			activityId: "act-1",
			sport: "Futsal",
			level: "Benjamins",
			coaches: [{ id: "coach-1", name: "Ricardo Pinto" }],
			athletes: [
				{
					id: "ath-1",
					name: "Tomás Ferreira",
					birthDate: "2017-03-12",
					gender: "M",
					jerseyNumber: 7,
				},
				{
					id: "ath-2",
					name: "Francisco Costa",
					birthDate: "2016-09-02",
					gender: "M",
					jerseyNumber: 10,
				},
			],
			schedule: [{ weekday: "MONDAY", startTime: "18:15", endTime: "19:15" }],
		},
		{
			id: "team-2",
			name: "Equipa B",
			activityId: "act-1",
			sport: "Futsal",
			level: "Benjamins",
			coaches: [],
			athletes: [],
			schedule: [],
		},
	]),
	fetchAvailableAthletes: vi.fn().mockResolvedValue([
		{
			id: "ath-3",
			name: "Martim Silva",
			birthDate: "2015-11-08",
			gender: "M",
		},
	]),
	createTeam: vi.fn().mockResolvedValue({
		id: "team-new",
		name: "Equipa C",
		activityId: "act-1",
		sport: "Futsal",
		level: "Benjamins",
		coaches: [],
		athletes: [],
		schedule: [],
	}),
	updateTeam: vi.fn(),
	deleteTeam: vi.fn().mockResolvedValue(undefined),
	addAthletesToTeam: vi.fn().mockImplementation((teamId: string) => {
		if (teamId === "team-1") {
			return Promise.resolve({
				id: "team-1",
				name: "Equipa A",
				activityId: "act-1",
				sport: "Futsal",
				level: "Benjamins",
				coaches: [{ id: "coach-1", name: "Ricardo Pinto" }],
				athletes: [
					{
						id: "ath-1",
						name: "Tomás Ferreira",
						birthDate: "2017-03-12",
						gender: "M",
						jerseyNumber: 7,
					},
					{
						id: "ath-2",
						name: "Francisco Costa",
						birthDate: "2016-09-02",
						gender: "M",
						jerseyNumber: 10,
					},
					{
						id: "ath-3",
						name: "Martim Silva",
						birthDate: "2015-11-08",
						gender: "M",
						jerseyNumber: null,
					},
				],
				schedule: [{ weekday: "MONDAY", startTime: "18:15", endTime: "19:15" }],
			});
		}
		return Promise.resolve({
			id: "team-2",
			name: "Equipa B",
			activityId: "act-1",
			sport: "Futsal",
			level: "Benjamins",
			coaches: [],
			athletes: [
				{
					id: "ath-3",
					name: "Martim Silva",
					birthDate: "2015-11-08",
					gender: "M",
					jerseyNumber: null,
				},
			],
			schedule: [],
		});
	}),
	removeAthleteFromTeam: vi.fn().mockResolvedValue(undefined),
	moveAthleteToTeam: vi.fn().mockResolvedValue({
		id: "team-2",
		name: "Equipa B",
		sport: "Futsal",
		level: "Infantis",
		activityId: "act-1",
		coaches: [],
		athletes: [],
	}),
	updateRosterEntry: vi.fn(),
}));

vi.mock("@/api/seasons", () => ({
	fetchActiveSeasonName: vi.fn().mockResolvedValue("2026/2027"),
	fetchSeasons: vi.fn().mockResolvedValue([
		{ id: "s1", name: "2025/2026", active: false },
		{ id: "s2", name: "2026/2027", active: true },
	]),
}));

function renderPage() {
	return render(
		<MemoryRouter>
			<TeamsPage />
		</MemoryRouter>,
	);
}

describe("AdminTeams", () => {
	beforeEach(() => {
		capturedOnDragEnd = null;
	});

	afterEach(() => {
		cleanup();
	});

	it("should render page heading and filters (no coach filter)", async () => {
		renderPage();

		await waitFor(() => {
			expect(screen.getByText("Equipas")).toBeInTheDocument();
		});
		expect(screen.getAllByLabelText("Modalidade").length).toBeGreaterThan(0);
		expect(screen.getByLabelText("Escalão / Atividade")).toBeInTheDocument();
		// Coach filter removed
		expect(screen.queryByLabelText("Treinador")).not.toBeInTheDocument();
	});

	it("should render team cards with names", async () => {
		renderPage();

		await waitFor(() => {
			expect(screen.getByText("Equipa A")).toBeInTheDocument();
			expect(screen.getByText("Equipa B")).toBeInTheDocument();
		});
	});

	it("should display coach name on team card", async () => {
		renderPage();

		await waitFor(() => {
			expect(screen.getAllByText("Ricardo Pinto").length).toBeGreaterThan(0);
			expect(screen.getAllByText("Sem treinador").length).toBeGreaterThan(0);
		});
	});

	it("should display athlete names in team", async () => {
		renderPage();

		await waitFor(() => {
			expect(screen.getAllByText("Tomás Ferreira").length).toBeGreaterThan(0);
			expect(screen.getAllByText("Francisco Costa").length).toBeGreaterThan(0);
		});
	});

	it("should display jersey numbers", async () => {
		renderPage();

		await waitFor(() => {
			expect(screen.getAllByText("7").length).toBeGreaterThan(0);
			expect(screen.getAllByText("10").length).toBeGreaterThan(0);
		});
	});

	it("should display athlete count per team", async () => {
		renderPage();

		await waitFor(() => {
			expect(screen.getAllByText("2 atleta(s)").length).toBeGreaterThan(0);
			expect(screen.getAllByText("0 atleta(s)").length).toBeGreaterThan(0);
		});
	});

	it("should show available athletes section", async () => {
		renderPage();

		await waitFor(() => {
			expect(screen.getAllByText(/Por distribuir/).length).toBeGreaterThan(0);
		});
		expect(screen.getAllByText("Martim Silva").length).toBeGreaterThan(0);
	});

	it("shows the compact create button on phones", async () => {
		vi.stubGlobal("matchMedia", (query: string) => ({
			matches: query === "(max-width: 767px)",
			addEventListener: () => {},
			removeEventListener: () => {},
		}));
		renderPage();

		const button = await screen.findByRole("button", { name: "Nova equipa" });

		expect(button).toHaveClass("w-11");
		expect(button).toHaveTextContent("add");
		vi.unstubAllGlobals();
	});

	it("should open create team dialog", async () => {
		const user = userEvent.setup();
		renderPage();

		await waitFor(() => {
			expect(screen.getByRole("button", { name: "Nova equipa" })).toBeInTheDocument();
		});

		await user.click(screen.getByRole("button", { name: "Nova equipa" }));

		await waitFor(() => {
			expect(screen.getByRole("dialog", { name: "Nova equipa" })).toBeInTheDocument();
		});
	});

	it("should open delete confirmation when clicking delete button", async () => {
		const user = userEvent.setup();
		renderPage();

		await waitFor(() => {
			expect(screen.getAllByRole("button", { name: "Eliminar equipa" }).length).toBeGreaterThan(0);
		});

		await user.click(screen.getAllByRole("button", { name: "Eliminar equipa" })[0]!);

		expect(screen.getByText(/Tem a certeza/)).toBeInTheDocument();
	});

	it("should call fetchTeams with sport when sport filter changes", async () => {
		const user = userEvent.setup();
		renderPage();

		await waitFor(() => {
			expect(screen.getAllByLabelText("Modalidade").length).toBeGreaterThan(0);
		});

		const sportSelect = screen.getAllByLabelText("Modalidade")[0]!;
		await user.selectOptions(sportSelect, "Voleibol");

		const { fetchTeams } = await import("@/api/teams");
		await waitFor(() => {
			expect(fetchTeams).toHaveBeenCalledWith("Voleibol", "2026/2027", undefined);
		});
	});

	it("should call fetchTeams with level when level filter changes", async () => {
		const user = userEvent.setup();
		renderPage();

		// Wait for teams to load (ensures activities also loaded for level options)
		await waitFor(() => {
			expect(screen.getAllByText("Equipa A").length).toBeGreaterThan(0);
		});

		const levelSelect = screen.getByLabelText("Escalão / Atividade");
		await user.selectOptions(levelSelect, "Benjamins");

		const { fetchTeams } = await import("@/api/teams");
		await waitFor(() => {
			expect(fetchTeams).toHaveBeenCalledWith("Futsal", "2026/2027", "Benjamins");
		});
	});

	it("should call fetchAvailableAthletes with sport and level", async () => {
		renderPage();

		const { fetchAvailableAthletes } = await import("@/api/teams");
		await waitFor(() => {
			expect(fetchAvailableAthletes).toHaveBeenCalledWith("Futsal", undefined, "2026/2027");
		});
	});

	// ── Drag and drop ──────────────────────────────────────────────────────

	it("drag handle is rendered for athletes already in a team", async () => {
		renderPage();
		await waitFor(() => expect(screen.getAllByText("Tomás Ferreira")[0]).toBeInTheDocument());
		const handles = screen.getAllByLabelText("Arrastar atleta");
		expect(handles.length).toBeGreaterThanOrEqual(2); // ath-1 and ath-2 in team-1
	});

	it("drag from pool to team calls addAthletesToTeam but not removeAthleteFromTeam", async () => {
		const { addAthletesToTeam, removeAthleteFromTeam } = await import("@/api/teams");
		vi.mocked(addAthletesToTeam).mockClear();
		vi.mocked(removeAthleteFromTeam).mockClear();

		renderPage();
		await waitFor(() => expect(screen.getAllByText("Martim Silva")[0]).toBeInTheDocument());

		capturedOnDragEnd?.({
			active: {
				id: "athlete-ath-3",
				data: { current: { athleteId: "ath-3", sourceTeamId: undefined } },
			},
			over: { id: "team-team-2", data: { current: { teamId: "team-2" } } },
		});

		await waitFor(() =>
			expect(addAthletesToTeam).toHaveBeenCalledWith("team-2", { athleteIds: ["ath-3"] }),
		);
		expect(removeAthleteFromTeam).not.toHaveBeenCalled();
	});

	it("drag from one team to another moves the athlete in one call", async () => {
		const { addAthletesToTeam, moveAthleteToTeam, removeAthleteFromTeam } = await import(
			"@/api/teams"
		);
		vi.mocked(addAthletesToTeam).mockClear();
		vi.mocked(removeAthleteFromTeam).mockClear();
		vi.mocked(moveAthleteToTeam).mockClear();

		renderPage();
		await waitFor(() => expect(screen.getAllByText("Tomás Ferreira")[0]).toBeInTheDocument());

		capturedOnDragEnd?.({
			active: {
				id: "athlete-ath-1",
				data: { current: { athleteId: "ath-1", sourceTeamId: "team-1" } },
			},
			over: { id: "team-team-2", data: { current: { teamId: "team-2" } } },
		});

		await waitFor(() =>
			expect(moveAthleteToTeam).toHaveBeenCalledWith("team-2", {
				athleteId: "ath-1",
				fromTeamId: "team-1",
			}),
		);
		expect(removeAthleteFromTeam).not.toHaveBeenCalled();
		expect(addAthletesToTeam).not.toHaveBeenCalled();
	});

	it("drag to the same team does nothing", async () => {
		const { addAthletesToTeam, removeAthleteFromTeam } = await import("@/api/teams");
		vi.mocked(addAthletesToTeam).mockClear();
		vi.mocked(removeAthleteFromTeam).mockClear();

		renderPage();
		await waitFor(() => expect(screen.getAllByText("Tomás Ferreira")[0]).toBeInTheDocument());

		capturedOnDragEnd?.({
			active: {
				id: "athlete-ath-1",
				data: { current: { athleteId: "ath-1", sourceTeamId: "team-1" } },
			},
			over: { id: "team-team-1", data: { current: { teamId: "team-1" } } },
		});

		await new Promise((r) => setTimeout(r, 50));
		expect(addAthletesToTeam).not.toHaveBeenCalled();
		expect(removeAthleteFromTeam).not.toHaveBeenCalled();
	});

	it("shows the no-active-season state and skips season-scoped requests", async () => {
		const { fetchActiveSeasonName } = await import("@/api/seasons");
		const { fetchTeams, fetchAvailableAthletes } = await import("@/api/teams");
		vi.mocked(fetchActiveSeasonName).mockResolvedValueOnce(null);
		vi.mocked(fetchTeams).mockClear();
		vi.mocked(fetchAvailableAthletes).mockClear();

		render(
			<MemoryRouter>
				<ActiveSeasonProvider>
					<TeamsPage />
				</ActiveSeasonProvider>
			</MemoryRouter>,
		);

		expect(await screen.findByText(/Sem época ativa/)).toBeInTheDocument();
		expect(screen.getByRole("link", { name: /Gerir épocas/ })).toHaveAttribute(
			"href",
			"/admin/configuracoes",
		);
		expect(fetchTeams).not.toHaveBeenCalled();
		expect(fetchAvailableAthletes).not.toHaveBeenCalled();
	});
});

describe("AdminTeams when the sports fail to load", () => {
	afterEach(() => {
		cleanup();
	});

	it("shows the error instead of loading forever", async () => {
		vi.mocked(fetchSports).mockRejectedValueOnce(new Error("down"));

		renderPage();

		expect(await screen.findByText("Erro ao carregar dados.")).toBeInTheDocument();
		expect(screen.queryByText(/A carregar/i)).not.toBeInTheDocument();
	});
});
