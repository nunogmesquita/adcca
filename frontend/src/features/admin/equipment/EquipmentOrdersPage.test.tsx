import { cleanup, render, screen, waitFor } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";
import { fetchAllEquipmentOrders } from "@/api/equipment";
import { EquipmentOrdersPage } from "./EquipmentOrdersPage";

const mockNavigate = vi.fn();

vi.mock("react-router", () => ({
	useNavigate: () => mockNavigate,
}));

vi.mock("@/api/equipment", () => ({
	fetchAllEquipmentOrders: vi.fn().mockResolvedValue([
		{
			id: "ord-1",
			athleteId: "ath-1",
			athleteName: "Tomás Ferreira",
			parentId: "par-1",
			parentName: "Ana Ferreira",
			coachId: null,
			coachName: null,
			recipientName: null,
			items: [],
			totalAmount: 25,
			billingMonth: "2026-10",
			status: "PENDING",
			paymentStatus: "NOT_INVOICED",
			overrideAmount: null,
			overrideReason: null,
			createdAt: "2026-09-20T10:00:00Z",
			pickupEmailSentAt: null,
		},
	]),
}));

vi.mock("@/api/seasons", () => ({
	fetchSeasons: vi.fn().mockResolvedValue([
		{ id: "s-1", name: "2026/2027", active: true },
		{ id: "s-2", name: "2025/2026", active: false },
	]),
}));

const mockedFetchOrders = vi.mocked(fetchAllEquipmentOrders);

describe("EquipmentOrdersPage", () => {
	afterEach(() => {
		cleanup();
		vi.clearAllMocks();
	});

	it("renders orders for the active season by default", async () => {
		render(<EquipmentOrdersPage />);

		await waitFor(() => {
			expect(screen.getByText("Tomás Ferreira")).toBeInTheDocument();
		});

		const seasonSelect = screen.getByLabelText("Selecionar época") as HTMLSelectElement;
		expect(seasonSelect.value).toBe("2026/2027");
		expect(mockedFetchOrders).toHaveBeenCalledWith({ season: "2026/2027" });
	});
});
