import { render, screen, waitFor } from "@testing-library/react";
import { describe, expect, it, vi } from "vitest";
import { AdminActivities } from "./AdminActivities";

vi.mock("../../api/admin", () => ({
	fetchAdminActivities: vi.fn().mockResolvedValue([
		{
			id: "act-1",
			code: "FUT1",
			sport: "Futsal",
			sportKey: "FUTSAL",
			level: "Petizes",
			season: "2026/2027",
			coach: "A definir",
			price: 27,
			location: "Pavilhão",
			programKey: "REGULAR",
		},
		{
			id: "act-2",
			code: "H-PAT1",
			sport: "Patinagem",
			sportKey: "PATINAGEM",
			level: "Vou Patinar!",
			season: "2026/2027",
			coach: null,
			price: 25,
			location: "Pavilhão",
			programKey: "HOOPI",
		},
	]),
}));

describe("AdminActivities", () => {
	it("should render activities table", async () => {
		render(<AdminActivities />);

		await waitFor(() => {
			expect(screen.getByText("FUT1")).toBeInTheDocument();
			expect(screen.getByText("H-PAT1")).toBeInTheDocument();
		});
	});

	it("should display sport and level", async () => {
		render(<AdminActivities />);

		await waitFor(() => {
			expect(screen.getByText("Futsal")).toBeInTheDocument();
			expect(screen.getByText("Petizes")).toBeInTheDocument();
			expect(screen.getByText("Patinagem")).toBeInTheDocument();
		});
	});

	it("should show program badges", async () => {
		render(<AdminActivities />);

		await waitFor(() => {
			expect(screen.getAllByText("REGULAR").length).toBeGreaterThan(0);
			expect(screen.getAllByText("HOOPI").length).toBeGreaterThan(0);
		});
	});

	it("should display price with EUR", async () => {
		render(<AdminActivities />);

		await waitFor(() => {
			expect(screen.getAllByText("27 EUR").length).toBeGreaterThan(0);
			expect(screen.getAllByText("25 EUR").length).toBeGreaterThan(0);
		});
	});
});
