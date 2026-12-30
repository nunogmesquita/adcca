import { cleanup, render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { MemoryRouter } from "react-router";
import { afterEach, describe, expect, it, vi } from "vitest";
import { fetchAllEquipmentOrders } from "@/api/equipment";
import { EquipmentOrdersSection } from "./EquipmentOrdersSection";

vi.mock("@/api/equipment", () => ({ fetchAllEquipmentOrders: vi.fn() }));

afterEach(() => {
	cleanup();
	vi.clearAllMocks();
});

const order = {
	id: "ord-1",
	athleteName: "Tomás Silva Ferreira",
	items: [{ itemId: "it-1", name: "Meias", size: "M", quantity: 2, price: 5, kitGroup: null }],
	totalAmount: 10,
	status: "PENDING",
	paymentStatus: "NOT_INVOICED",
	createdAt: "2026-10-20T10:00:00Z",
};

const show = (person: { athleteId?: string }) =>
	render(<EquipmentOrdersSection {...person} />, { wrapper: MemoryRouter });

describe("EquipmentOrdersSection", () => {
	it("lists the orders of one athlete, each linking to its page", async () => {
		vi.mocked(fetchAllEquipmentOrders).mockResolvedValue([order] as never);
		show({ athleteId: "ath-1" });

		const link = await screen.findByRole("link", { name: /Tomás Ferreira/ });
		expect(link).toHaveAttribute("href", "/admin/equipamentos/ord-1");
		expect(link).toHaveTextContent("Meias — Tamanho: M ×2");
		expect(fetchAllEquipmentOrders).toHaveBeenCalledWith({ athleteId: "ath-1" });
	});

	it("asks again after a failed load", async () => {
		vi.mocked(fetchAllEquipmentOrders)
			.mockRejectedValueOnce(new Error("Sem ligação ao servidor."))
			.mockResolvedValue([]);
		show({ athleteId: "ath-1" });

		expect(await screen.findByRole("alert")).toHaveTextContent("Sem ligação ao servidor.");
		await userEvent.click(screen.getByRole("button", { name: "Tentar de novo" }));
		expect(await screen.findByText("Nenhuma encomenda de equipamento.")).toBeInTheDocument();
	});

	it("never asks for everybody's orders", () => {
		show({});
		expect(fetchAllEquipmentOrders).not.toHaveBeenCalled();
	});
});
