import { cleanup, render, screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { MemoryRouter } from "react-router";
import { afterEach, describe, expect, it, vi } from "vitest";
import { CampRefundsPanel } from "./CampRefundsPanel";

const api = vi.hoisted(() => ({
	fetchCampRefunds: vi.fn(),
	markCampRefunded: vi.fn(),
}));
vi.mock("@/api/campRefunds", async (importOriginal) => ({
	...(await importOriginal<typeof import("@/api/campRefunds")>()),
	...api,
}));

afterEach(() => {
	cleanup();
	vi.clearAllMocks();
});

const refund = {
	id: "r-1",
	kind: "COLONIAS" as const,
	enrollmentId: "col-1",
	childName: "Rita Costa",
	parentName: "Pedro Costa",
	editionId: "ed-1",
	editionName: "Colónias 2027",
	amount: 130,
	reason: "Inscrição cancelada depois de paga",
	createdAt: null,
	refundedAt: null,
};

describe("CampRefundsPanel", () => {
	it("lists the edition's refunds for its camp, linking to the place", async () => {
		api.fetchCampRefunds.mockResolvedValue([refund]);
		render(<CampRefundsPanel kind="COLONIAS" editionId="ed-1" />, { wrapper: MemoryRouter });

		expect(await screen.findByRole("link", { name: "Rita Costa" })).toHaveAttribute(
			"href",
			"/admin/colonias/col-1",
		);
		expect(api.fetchCampRefunds).toHaveBeenCalledWith("COLONIAS", "ed-1");
	});

	it("takes a refund off the list once marked refunded", async () => {
		api.fetchCampRefunds.mockResolvedValue([refund]);
		api.markCampRefunded.mockResolvedValue({ ...refund, refundedAt: "2026-12-01T10:00:00Z" });
		render(<CampRefundsPanel kind="COLONIAS" editionId="ed-1" />, { wrapper: MemoryRouter });

		await userEvent.click(await screen.findByRole("button", { name: "Marcar como reembolsado" }));

		expect(api.markCampRefunded).toHaveBeenCalledWith("r-1");
		await waitFor(() => expect(screen.queryByText("Rita Costa")).toBeNull());
	});

	it("shows nothing when there is nothing to refund", async () => {
		api.fetchCampRefunds.mockResolvedValue([]);
		const { container } = render(<CampRefundsPanel kind="FERIAS" editionId="ed-1" />, {
			wrapper: MemoryRouter,
		});
		await waitFor(() => expect(api.fetchCampRefunds).toHaveBeenCalled());
		expect(container).toBeEmptyDOMElement();
	});
});
