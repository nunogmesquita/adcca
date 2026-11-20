import { cleanup, render, screen } from "@testing-library/react";
import { MemoryRouter } from "react-router";
import { afterEach, describe, expect, it, vi } from "vitest";
import { ParentEquipmentPage } from "./ParentEquipmentPage";

const api = vi.hoisted(() => ({ fetchPortalEquipmentOrders: vi.fn() }));
vi.mock("@/api/parentPortal", () => api);
const portal = vi.hoisted(() => ({ children: [{ role: "MAIN" }] as { role: string }[] }));
vi.mock("../layout/ParentPortalContext", () => ({
	useParentPortal: () => ({ me: { children: portal.children }, reload: vi.fn() }),
}));

afterEach(() => {
	cleanup();
	vi.clearAllMocks();
	portal.children = [{ role: "MAIN" }];
});

const order = (status: string) => ({
	id: "o1",
	athleteId: "a1",
	athleteName: "Tomás",
	createdAt: "2026-11-02T10:00:00Z",
	status,
	paymentStatus: "INVOICED",
	total: 40,
	lines: [
		{ name: "Futsal", size: null, quantity: 1, delivered: true, deliveredOn: "2026-12-03" },
		{ name: "Mochila", size: null, quantity: 1, delivered: false, deliveredOn: null },
	],
});

function show() {
	render(
		<MemoryRouter>
			<ParentEquipmentPage />
		</MemoryRouter>,
	);
}

describe("ParentEquipmentPage", () => {
	it("tells the family what was already handed over and when", async () => {
		api.fetchPortalEquipmentOrders.mockResolvedValue([order("PARTIALLY_DELIVERED")]);
		show();
		expect(await screen.findByText("Entregue em parte")).toBeInTheDocument();
		expect(screen.getByText(/Entregue a 03\/12\/2026/)).toBeInTheDocument();
	});

	it("doesn't repeat it on every line once the order is complete", async () => {
		api.fetchPortalEquipmentOrders.mockResolvedValue([order("COMPLETED")]);
		show();
		expect(await screen.findByText("Concluída")).toBeInTheDocument();
		expect(screen.queryByText(/Entregue a/)).not.toBeInTheDocument();
	});

	it("offers ordering only to a parent who is the main guardian of a child", async () => {
		api.fetchPortalEquipmentOrders.mockResolvedValue([]);
		show();
		expect(await screen.findByRole("link", { name: "Encomendar equipamento" })).toBeInTheDocument();
		cleanup();

		portal.children = [{ role: "CO" }];
		show();
		await screen.findByText(/Ainda não/);
		expect(screen.queryByRole("link", { name: "Encomendar equipamento" })).toBeNull();
	});
});
