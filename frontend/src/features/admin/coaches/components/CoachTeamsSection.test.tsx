import { cleanup, render, screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { MemoryRouter } from "react-router";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { CoachTeamsSection } from "./CoachTeamsSection";

const api = vi.hoisted(() => ({ fetchCoachTeams: vi.fn() }));
const seasonApi = vi.hoisted(() => ({ fetchSeasons: vi.fn() }));

vi.mock("@/api/coaches", () => api);
vi.mock("@/api/seasons", () => seasonApi);

const teams = [
	{
		id: "t1",
		name: "Iniciados A",
		sport: "Futsal",
		level: "INICIADOS",
		functions: [
			{ function: "TREINADOR_PRINCIPAL", label: null },
			{ function: "OUTRO", label: "Scout" },
		],
	},
];

beforeEach(() => {
	seasonApi.fetchSeasons.mockResolvedValue([
		{ id: "s2", name: "2026/2027", active: true },
		{ id: "s1", name: "2025/2026", active: false },
	]);
	api.fetchCoachTeams.mockReset().mockResolvedValue(teams);
});

afterEach(cleanup);

describe("CoachTeamsSection", () => {
	it("shows the teams of the active season with level and role", async () => {
		render(<CoachTeamsSection coachId="c1" />, { wrapper: MemoryRouter });

		expect(await screen.findByText("Iniciados A")).toBeInTheDocument();
		expect(screen.getByText("INICIADOS")).toBeInTheDocument();
		expect(screen.getByText("Treinador principal, Scout")).toBeInTheDocument();
		await waitFor(() => expect(api.fetchCoachTeams).toHaveBeenLastCalledWith("c1", "2026/2027"));
	});

	it("loads another season when it is picked", async () => {
		render(<CoachTeamsSection coachId="c1" />, { wrapper: MemoryRouter });
		await screen.findByText("Iniciados A");

		await userEvent.selectOptions(screen.getByRole("combobox"), "2025/2026");

		await waitFor(() => expect(api.fetchCoachTeams).toHaveBeenLastCalledWith("c1", "2025/2026"));
	});

	it("says so when the person is on no team that season", async () => {
		api.fetchCoachTeams.mockResolvedValue([]);
		render(<CoachTeamsSection coachId="c1" />, { wrapper: MemoryRouter });

		expect(await screen.findByText("Sem equipas nesta época.")).toBeInTheDocument();
	});

	it("shows an error when the teams cannot be loaded", async () => {
		api.fetchCoachTeams.mockRejectedValue(new Error("x"));
		render(<CoachTeamsSection coachId="c1" />, { wrapper: MemoryRouter });

		expect(await screen.findByText("Não foi possível carregar as equipas.")).toBeInTheDocument();
	});
});
