import { render, screen, waitFor } from "@testing-library/react";
import { describe, expect, it, vi } from "vitest";
import { AdminActivities } from "./AdminActivities";

vi.mock("../../api/admin", () => ({
	fetchSeasons: vi.fn().mockResolvedValue([
		{ id: "s1", name: "2026/2027", isActive: true },
	]),
	fetchAdminActivities: vi.fn().mockResolvedValue([
		{
			id: "act-1",
			code: "FUT1",
			sport: "Futsal",
			sportKey: "FUTSAL",
			level: "Petizes",
			season: "2026/2027",
			schedule: [],
			coach: "A definir",
			price: 27,
			location: "Pavilhão",
			locationKey: "PAVILHAO",
			programKey: "REGULAR",
			birthYears: [],
			schoolYears: [],
			startDate: null,
			note: null,
		},
		{
			id: "act-2",
			code: "H-PAT1",
			sport: "Patinagem",
			sportKey: "PATINAGEM",
			level: "Vou Patinar!",
			season: "2026/2027",
			schedule: [],
			coach: null,
			price: 25,
			location: "Pavilhão",
			locationKey: "PAVILHAO",
			programKey: "HOOPI",
			birthYears: [],
			schoolYears: [],
			startDate: null,
			note: null,
		},
	]),
	activateSeason: vi.fn(),
	deleteActivity: vi.fn(),
	fetchLevels: vi.fn().mockResolvedValue([]),
}));

describe("AdminActivities", () => {
	it("should render activities table with codes", async () => {
		render(<AdminActivities />);

		await waitFor(() => {
			expect(screen.getAllByText("FUT1").length).toBeGreaterThan(0);
			expect(screen.getAllByText("H-PAT1").length).toBeGreaterThan(0);
		});
	});

	it("should display sport and level", async () => {
		render(<AdminActivities />);

		await waitFor(() => {
			expect(screen.getAllByText("Futsal").length).toBeGreaterThan(0);
			expect(screen.getAllByText("Petizes").length).toBeGreaterThan(0);
		});
	});

	it("should show season selector", async () => {
		render(<AdminActivities />);

		await waitFor(() => {
			expect(screen.getAllByText("Época:").length).toBeGreaterThan(0);
		});
	});

	it("should show create activity button", async () => {
		render(<AdminActivities />);

		await waitFor(() => {
			expect(screen.getAllByText("+ Criar atividade").length).toBeGreaterThan(0);
		});
	});
});
