import { cleanup, render, screen, waitFor, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { MemoryRouter } from "react-router";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import type { MyTeam } from "@/api/coachTeams";
import { ApiError } from "@/api/http";
import { MinhasEquipasPage } from "./MinhasEquipasPage";

const api = vi.hoisted(() => ({
	fetchMyTeams: vi.fn(),
	fetchOtherTeams: vi.fn(),
	fetchSeasons: vi.fn(),
}));

vi.mock("@/api/coachTeams", () => ({
	fetchMyTeams: api.fetchMyTeams,
	fetchOtherTeams: api.fetchOtherTeams,
}));
vi.mock("@/api/seasons", () => ({ fetchSeasons: api.fetchSeasons }));
vi.mock("@/auth/AuthContext", () => ({ useAuth: () => ({ user: { isAdmin: true } }) }));

const seasons = [
	{ id: "1", name: "2025/2026", active: false },
	{ id: "2", name: "2026/2027", active: true },
];

function team(id: string, name: string): MyTeam {
	return {
		id,
		name,
		sport: "Futsal",
		level: "Iniciados",
		athleteCount: 12,
		schedule: [],
		competitionSummary: null,
	};
}

function show() {
	return render(
		<MemoryRouter>
			<MinhasEquipasPage />
		</MemoryRouter>,
	);
}

beforeEach(() => {
	api.fetchMyTeams.mockReset();
	api.fetchOtherTeams.mockReset().mockResolvedValue([]);
	api.fetchSeasons.mockReset().mockResolvedValue(seasons);
});

afterEach(() => {
	cleanup();
});

describe("MinhasEquipasPage", () => {
	it("lists other coaches' teams of the season apart, marked read-only", async () => {
		api.fetchMyTeams.mockResolvedValue([team("a", "Iniciados A")]);
		api.fetchOtherTeams.mockResolvedValue([team("b", "Juvenis A")]);

		show();

		const others = await screen.findByRole("region", { name: "Outras equipas" });
		expect(within(others).getByRole("link", { name: /Juvenis A/ })).toHaveAttribute(
			"href",
			"/treinador/equipas/b",
		);
		expect(within(others).getByText("Só consulta")).toBeInTheDocument();
		expect(api.fetchOtherTeams).toHaveBeenCalledWith("2026/2027");
	});

	it("lists the teams of the active season as links", async () => {
		api.fetchMyTeams.mockResolvedValue([team("a", "Iniciados A"), team("b", "Iniciados B")]);

		show();

		expect(await screen.findByRole("link", { name: /Iniciados A/ })).toHaveAttribute(
			"href",
			"/treinador/equipas/a",
		);
		expect(screen.getByRole("link", { name: /Iniciados B/ })).toBeInTheDocument();
		expect(api.fetchMyTeams).toHaveBeenCalledWith("2026/2027");
	});

	it("tells a coach without teams what is missing", async () => {
		api.fetchMyTeams.mockResolvedValue([]);

		show();

		expect(
			await screen.findByText("Não tem equipas atribuídas para esta época."),
		).toBeInTheDocument();
	});

	it("shows the error and no teams when loading fails", async () => {
		api.fetchMyTeams.mockRejectedValue(new Error("Sem ligação"));

		show();

		expect(await screen.findByRole("alert")).toHaveTextContent("Sem ligação");
		expect(screen.queryByRole("link")).toBeNull();
	});

	it("explains an account without a coach record instead of showing an error", async () => {
		api.fetchMyTeams.mockRejectedValue(new ApiError("Nenhum treinador", 403, "NOT_A_COACH"));

		show();

		expect(await screen.findByRole("status")).toHaveTextContent(
			"não está associada a um treinador",
		);
		expect(screen.queryByRole("alert")).toBeNull();
		expect(screen.queryByText("Não tem equipas atribuídas para esta época.")).toBeNull();
	});

	it("loads another season's teams when it is picked", async () => {
		api.fetchMyTeams.mockImplementation((season: string) =>
			Promise.resolve(
				season === "2025/2026" ? [team("old", "Infantis")] : [team("a", "Iniciados A")],
			),
		);
		show();
		await screen.findByRole("link", { name: /Iniciados A/ });

		await userEvent.selectOptions(screen.getByRole("combobox"), "2025/2026");

		expect(await screen.findByRole("link", { name: /Infantis/ })).toBeInTheDocument();
		expect(screen.queryByRole("link", { name: /Iniciados A/ })).toBeNull();
	});

	it("does nothing until a season is chosen", async () => {
		api.fetchSeasons.mockResolvedValue([{ id: "1", name: "2025/2026", active: false }]);

		show();

		await waitFor(() => expect(screen.getByRole("combobox")).toBeInTheDocument());
		expect(api.fetchMyTeams).not.toHaveBeenCalled();
	});
});
