import { render, screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { MemoryRouter } from "react-router-dom";
import { describe, expect, it, vi } from "vitest";

vi.mock("../../api/admin", () => ({
	fetchAdminActivities: vi.fn().mockResolvedValue([
		{
			id: "act-1",
			sport: "Futsal",
			sportKey: "FUTSAL",
			level: "Benjamins",
			season: "2026/2027",
			schedule: [],
			coach: "Ricardo Pinto",
			price: 28,
			location: "Pavilhão",
			locationKey: "PAVILHAO",
			programKey: "REGULAR",
			birthYears: [2016, 2017],
			schoolYears: [],
			startDate: null,
			note: null,
		},
	]),
	fetchCoaches: vi.fn().mockResolvedValue([
		{
			id: "coach-1",
			name: "Ricardo Pinto",
			birthDate: null,
			specialities: ["Futsal"],
			phone: null,
			email: null,
			nif: null,
			cc: null,
		},
		{
			id: "coach-2",
			name: "Filipa Sousa",
			birthDate: null,
			specialities: ["Voleibol"],
			phone: null,
			email: null,
			nif: null,
			cc: null,
		},
	]),
	fetchAdminEnrollments: vi.fn().mockResolvedValue([
		{
			id: "sub-1",
			athlete: {
				id: "ath-3",
				name: "Martim Silva",
				birthDate: "2015-11-08",
				gender: "M",
				schoolYear: "ANO_6",
				phone: null,
				nif: null,
				cc: null,
				niss: null,
				healthNumber: null,
				address: null,
				zipCode: null,
				city: null,
				height: null,
				weight: null,
				isCaldinhasStudent: true,
			},
			parentName: "João Silva",
			parentEmail: "joao@example.com",
			season: "2026/2027",
			selections: [
				{
					enrollmentId: "e-1",
					sport: "Futsal",
					sportKey: "FUTSAL",
					levelGroup: "BENJAMINS",
				},
			],
			hasSibling: false,
			isCoachChild: false,
			createdAt: "2026-06-20T14:00:00Z",
		},
	]),
}));

vi.mock("../../api/teams", () => ({
	fetchTeams: vi.fn().mockResolvedValue([
		{
			id: "team-1",
			name: "Equipa A",
			activityId: "act-1",
			sport: "Futsal",
			sportKey: "FUTSAL",
			level: "Benjamins",
			coach: { id: "coach-1", name: "Ricardo Pinto" },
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
			schedule: [
				{ weekday: "Segunda-feira", weekdayKey: "MONDAY", startTime: "18:15", endTime: "19:15" },
			],
		},
		{
			id: "team-2",
			name: "Equipa B",
			activityId: "act-1",
			sport: "Futsal",
			sportKey: "FUTSAL",
			level: "Benjamins",
			coach: null,
			athletes: [],
			schedule: [],
		},
	]),
	createTeam: vi.fn().mockResolvedValue({
		id: "team-new",
		name: "Equipa C",
		activityId: "act-1",
		sport: "Futsal",
		sportKey: "FUTSAL",
		level: "Benjamins",
		coach: null,
		athletes: [],
		schedule: [],
	}),
	updateTeam: vi.fn(),
	deleteTeam: vi.fn().mockResolvedValue(undefined),
	addAthletesToTeam: vi.fn().mockResolvedValue({
		id: "team-2",
		name: "Equipa B",
		activityId: "act-1",
		sport: "Futsal",
		sportKey: "FUTSAL",
		level: "Benjamins",
		coach: null,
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
	}),
	removeAthleteFromTeam: vi.fn().mockResolvedValue(undefined),
	updateJerseyNumber: vi.fn(),
	setTeamsTokenProvider: vi.fn(),
}));

// Import after mocks
import { AdminTeams } from "./AdminTeams";

function renderPage() {
	return render(
		<MemoryRouter>
			<AdminTeams />
		</MemoryRouter>,
	);
}

describe("AdminTeams", () => {
	it("should render page heading and filters", async () => {
		renderPage();

		await waitFor(() => {
			expect(screen.getByText("Equipas")).toBeInTheDocument();
		});
		expect(screen.getAllByLabelText("Modalidade").length).toBeGreaterThan(0);
		expect(screen.getByLabelText("Escalão / Atividade")).toBeInTheDocument();
		expect(screen.getByLabelText("Treinador")).toBeInTheDocument();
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
			expect(screen.getAllByText("2 atletas").length).toBeGreaterThan(0);
			expect(screen.getAllByText("0 atletas").length).toBeGreaterThan(0);
		});
	});

	it("should show available athletes section", async () => {
		renderPage();

		await waitFor(() => {
			expect(screen.getAllByText(/Atletas disponíveis/).length).toBeGreaterThan(0);
		});
		expect(screen.getAllByText("Martim Silva").length).toBeGreaterThan(0);
	});

	it("should open create team dialog", async () => {
		const user = userEvent.setup();
		renderPage();

		await waitFor(() => {
			expect(screen.getAllByText("+ Nova equipa").length).toBeGreaterThan(0);
		});

		await user.click(screen.getAllByText("+ Nova equipa")[0]);

		await waitFor(() => {
			expect(screen.getByText("Criar equipa")).toBeInTheDocument();
		});
	});

	it("should open delete confirmation when clicking delete button", async () => {
		const user = userEvent.setup();
		renderPage();

		await waitFor(() => {
			expect(screen.getAllByTitle("Eliminar equipa").length).toBeGreaterThan(0);
		});

		await user.click(screen.getAllByTitle("Eliminar equipa")[0]);

		expect(screen.getByText(/Tem a certeza/)).toBeInTheDocument();
	});

	it("should filter by sport", async () => {
		const user = userEvent.setup();
		renderPage();

		await waitFor(() => {
			expect(screen.getAllByLabelText("Modalidade").length).toBeGreaterThan(0);
		});

		const sportSelect = screen.getAllByLabelText("Modalidade")[0];
		await user.selectOptions(sportSelect, "VOLEIBOL");

		const { fetchTeams } = await import("../../api/teams");
		await waitFor(() => {
			expect(fetchTeams).toHaveBeenCalledWith("VOLEIBOL");
		});
	});
});
