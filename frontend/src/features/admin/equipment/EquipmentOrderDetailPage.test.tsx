import { cleanup, render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { MemoryRouter, Route, Routes } from "react-router";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { EquipmentOrderDetailPage } from "./EquipmentOrderDetailPage";

const api = vi.hoisted(() => ({
	fetchEquipmentOrderById: vi.fn(),
	fetchEquipmentItems: vi.fn(),
	fetchKitGroups: vi.fn(),
	deleteEquipmentOrder: vi.fn(),
	overrideEquipmentOrderAmount: vi.fn(),
	sendEquipmentPickupEmail: vi.fn(),
	updateEquipmentOrderItems: vi.fn(),
	updateEquipmentOrderStatus: vi.fn(),
}));

vi.mock("@/api/equipment", () => api);

const order = {
	id: "ord-1",
	athleteId: "ath-1",
	athleteName: "Tomás Ferreira",
	parentId: "par-1",
	parentName: "Ana Ferreira",
	coachId: null,
	coachName: null,
	recipientName: null,
	items: [],
	kits: [],
	totalAmount: 20,
	billingMonth: "2026-11",
	status: "PENDING",
	paymentStatus: "INVOICED",
	overrideAmount: null,
	overrideReason: null,
	createdAt: "2026-10-20T10:00:00Z",
	pickupEmailSentAt: null,
};

function show() {
	render(
		<MemoryRouter initialEntries={["/admin/equipamentos/ord-1"]}>
			<Routes>
				<Route path="/admin/equipamentos/:id" element={<EquipmentOrderDetailPage />} />
				<Route path="/admin/equipamentos" element={<p>lista de encomendas</p>} />
			</Routes>
		</MemoryRouter>,
	);
}

beforeEach(() => {
	api.fetchEquipmentOrderById.mockResolvedValue(order);
	api.fetchEquipmentItems.mockResolvedValue([]);
	api.fetchKitGroups.mockResolvedValue([]);
});

afterEach(() => {
	cleanup();
	vi.clearAllMocks();
});

describe("EquipmentOrderDetailPage delete", () => {
	it("deletes the order once confirmed and goes back to the list", async () => {
		api.deleteEquipmentOrder.mockResolvedValue(undefined);
		show();

		await userEvent.click(await screen.findByRole("button", { name: "Eliminar" }));
		expect(screen.getByText(/Eliminar a encomenda de Tomás Ferreira/)).toBeInTheDocument();
		const buttons = screen.getAllByRole("button", { name: "Eliminar" });
		await userEvent.click(buttons[buttons.length - 1]);

		expect(api.deleteEquipmentOrder).toHaveBeenCalledWith("ord-1");
		expect(await screen.findByText("lista de encomendas")).toBeInTheDocument();
	});

	it("stays on the order and says why when it cannot be deleted", async () => {
		api.deleteEquipmentOrder.mockRejectedValue(
			new Error("Já paga — cancele a encomenda em vez de a eliminar"),
		);
		show();

		await userEvent.click(await screen.findByRole("button", { name: "Eliminar" }));
		const buttons = screen.getAllByRole("button", { name: "Eliminar" });
		await userEvent.click(buttons[buttons.length - 1]);

		expect(await screen.findByText(/Já paga — cancele a encomenda/)).toBeInTheDocument();
		expect(screen.queryByText("lista de encomendas")).toBeNull();
	});
});
