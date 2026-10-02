import { cleanup, render, screen, waitFor } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";
import { fetchParents } from "@/api/parents";
import { ParentsPage } from "./ParentsPage";

const mockNavigate = vi.fn();

vi.mock("react-router", () => ({
	useNavigate: () => mockNavigate,
}));

vi.mock("@/api/parents", () => ({
	fetchParents: vi.fn().mockResolvedValue([
		{
			id: "par-1",
			name: "Ana Ferreira",
			email: "ana@email.com",
			phone: "912345678",
			nif: null,
			relation: "MAE",
			whatsAppConsent: true,
			athleteCount: 1,
			athleteNames: ["Tomás Ferreira"],
			totalMonthlyFee: null,
			deletedAt: null,
		},
	]),
	fetchParentById: vi.fn(),
}));

vi.mock("@/api/seasons", () => ({
	fetchSeasons: vi.fn().mockResolvedValue([
		{ id: "s-1", name: "2026/2027", active: true },
		{ id: "s-2", name: "2025/2026", active: false },
	]),
}));

const mockedFetchParents = vi.mocked(fetchParents);

describe("ParentsPage", () => {
	afterEach(() => {
		cleanup();
		vi.clearAllMocks();
	});

	it("renders parents for the active season by default", async () => {
		render(<ParentsPage />);

		await waitFor(() => {
			expect(screen.getByText("Ana Ferreira")).toBeInTheDocument();
		});

		const seasonSelect = screen.getByLabelText("Selecionar época") as HTMLSelectElement;
		expect(seasonSelect.value).toBe("2026/2027");
		// Active season forwarded to the API (not deleted, with season name).
		expect(mockedFetchParents).toHaveBeenCalledWith(false, "2026/2027");
	});
});
