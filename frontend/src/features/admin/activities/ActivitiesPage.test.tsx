import { render, screen, waitFor } from "@testing-library/react";
import { MemoryRouter } from "react-router-dom";
import { describe, expect, it, vi } from "vitest";
import { AdminActivities } from "./AdminActivities";

vi.mock("../../api/admin", () => ({
	fetchSeasons: vi.fn().mockResolvedValue([{ id: "s1", name: "2026/2027", active: true }]),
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

describe("AdminActivities", () => {
	it("should render activities table with codes", async () => {
		render(
			<MemoryRouter>
				<AdminActivities />
			</MemoryRouter>,
		);

		await waitFor(() => {
			expect(screen.getAllByText("Futsal").length).toBeGreaterThan(0);
		});
	});

	it("should display sport and level", async () => {
		render(
			<MemoryRouter>
				<AdminActivities />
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
				<AdminActivities />
			</MemoryRouter>,
		);

		await waitFor(() => {
			expect(screen.getAllByLabelText("Selecionar época").length).toBeGreaterThan(0);
		});
	});

	it("should show create activity button", async () => {
		render(
			<MemoryRouter>
				<AdminActivities />
			</MemoryRouter>,
		);

		await waitFor(() => {
			expect(screen.getAllByText("+ Criar atividade").length).toBeGreaterThan(0);
		});
	});
});
