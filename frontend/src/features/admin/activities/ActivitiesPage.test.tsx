import { render, screen, waitFor, within } from "@testing-library/react";
import { MemoryRouter } from "react-router";
import { describe, expect, it, vi } from "vitest";
import { fetchAdminActivities } from "@/api/admin";
import { ActivitiesPage } from "./ActivitiesPage";

vi.mock("@/api/admin", () => ({
	fetchSeasons: vi.fn().mockResolvedValue([
		{ id: "s0", name: "2025/2026", active: false },
		{ id: "s1", name: "2026/2027", active: true },
	]),
	fetchAdminActivities: vi.fn().mockResolvedValue([
		{
			id: "act-1",
			sport: "Futsal",

			level: "Petizes",
			season: "2026/2027",
			schedule: [],
			coach: "Prof. João",
			price: 27,
			location: "Pavilhão",

			program: "Regular",
			birthYears: [],
			schoolYears: [],
			startDate: null,
			note: null,
		},
	]),
	activateSeason: vi.fn(),
	deleteActivity: vi.fn(),
	fetchCoaches: vi.fn().mockResolvedValue([]),
	fetchSports: vi.fn().mockResolvedValue(["Futsal", "Voleibol", "Xadrez"]),
	fetchLocations: vi.fn().mockResolvedValue(["Pavilhão", "Ginásio Pequeno"]),
	fetchPrograms: vi.fn().mockResolvedValue(["Regular", "Hoopi"]),
}));

vi.mock("@/api/activities", async () => {
	return await vi.importMock<typeof import("@/api/admin")>("@/api/admin");
});

vi.mock("@/api/seasons", async () => {
	return await vi.importMock<typeof import("@/api/admin")>("@/api/admin");
});

describe("AdminActivities", () => {
	it("should render activities table with codes", async () => {
		render(
			<MemoryRouter>
				<ActivitiesPage />
			</MemoryRouter>,
		);

		await waitFor(() => {
			expect(screen.getAllByText("Futsal").length).toBeGreaterThan(0);
		});
	});

	it("should display sport and level", async () => {
		render(
			<MemoryRouter>
				<ActivitiesPage />
			</MemoryRouter>,
		);

		await waitFor(() => {
			expect(screen.getAllByText("Futsal").length).toBeGreaterThan(0);
			expect(screen.getAllByText("Petizes").length).toBeGreaterThan(0);
		});
	});

	it("should show season selector", async () => {
		render(
			<MemoryRouter>
				<ActivitiesPage />
			</MemoryRouter>,
		);

		await waitFor(() => {
			expect(screen.getAllByLabelText("Selecionar época").length).toBeGreaterThan(0);
		});
	});

	it("should show create activity button", async () => {
		render(
			<MemoryRouter>
				<ActivitiesPage />
			</MemoryRouter>,
		);

		await waitFor(() => {
			expect(screen.getAllByRole("button", { name: "Criar atividade" }).length).toBeGreaterThan(0);
		});
	});

	it("opens on the season in the address, so coming back from an activity keeps it", async () => {
		const { container } = render(
			<MemoryRouter initialEntries={["/admin/atividades?epoca=2025%2F2026"]}>
				<ActivitiesPage />
			</MemoryRouter>,
		);

		await waitFor(() =>
			expect(within(container).getByLabelText("Selecionar época")).toHaveValue("2025/2026"),
		);
		// The list is fetched in an effect after the season is picked; on a slow runner it lands later.
		await waitFor(() => expect(fetchAdminActivities).toHaveBeenLastCalledWith("2025/2026"));
	});
});
