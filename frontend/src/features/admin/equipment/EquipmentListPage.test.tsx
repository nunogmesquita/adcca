import { cleanup, render, screen, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { MemoryRouter, Route, Routes } from "react-router";
import { afterEach, describe, expect, it, vi } from "vitest";
import { EquipmentListPage } from "./EquipmentListPage";
import type { OrderExport } from "./orderExport";

vi.mock("./CreateEquipmentOrderForm", () => ({
	CreateEquipmentOrderForm: ({
		onSave,
		onCancel,
	}: {
		onSave: (id: string) => void;
		onCancel: () => void;
	}) => (
		<>
			<button type="button" onClick={() => onSave("o9")}>
				Criar
			</button>
			<button type="button" onClick={onCancel}>
				Voltar
			</button>
		</>
	),
}));
vi.mock("./config/EquipmentItemsTab", () => ({ EquipmentItemsTab: () => <p>artigos</p> }));
vi.mock("./config/EquipmentKitsTab", () => ({ EquipmentKitsTab: () => <p>kits</p> }));

afterEach(cleanup);

const EXPORT: OrderExport = {
	title: "Encomendas",
	fileName: "encomendas",
	ownerColumns: [{ key: "who", label: "Quem" }],
	sections: [
		{ value: "PENDING", label: "Pendente" },
		{ value: "UNPAID", label: "Sem pagamento" },
	],
	orders: ["PENDING", "UNPAID", "UNPAID"].map((section) => ({
		owner: { who: "Ana" },
		items: [],
		section,
		status: "Pendente",
		payment: "Paga",
		totalAmount: 10,
	})),
};

function show(at = "/admin/equipamentos/loja") {
	render(
		<MemoryRouter initialEntries={[at]}>
			<Routes>
				<Route path="/admin/equipamentos/o9" element={<p>a nova encomenda</p>} />
				<Route
					path="*"
					element={
						<EquipmentListPage subtitle="Encomendas do público" orderExport={EXPORT}>
							<p>lista</p>
						</EquipmentListPage>
					}
				/>
			</Routes>
		</MemoryRouter>,
	);
}

describe("EquipmentListPage", () => {
	it("creates an order, and opens it", async () => {
		show();

		await userEvent.click(screen.getByRole("button", { name: "Nova encomenda" }));
		expect(screen.queryByText("lista")).not.toBeInTheDocument();
		await userEvent.click(screen.getByRole("button", { name: "Criar" }));

		expect(screen.getByText("a nova encomenda")).toBeInTheDocument();
	});

	it("goes back to the same list when the new order is given up", async () => {
		show();

		await userEvent.click(screen.getByRole("button", { name: "Nova encomenda" }));
		await userEvent.click(screen.getByRole("button", { name: "Voltar" }));

		expect(screen.getByText("lista")).toBeInTheDocument();
		expect(screen.getByRole("link", { name: "Loja" })).toHaveAttribute("aria-current", "page");
	});

	it("exports one section of the list, or all of it", async () => {
		show();

		await userEvent.click(screen.getByRole("button", { name: "Exportar detalhado" }));
		const dialog = await screen.findByRole("dialog", { name: "Exportar equipamentos" });
		expect(within(dialog).getByText(/^3 encomendas/)).toBeInTheDocument();
		await userEvent.selectOptions(within(dialog).getByRole("combobox"), "Pendente");

		expect(within(dialog).getByText(/^1 encomendas/)).toBeInTheDocument();
	});

	it("sets up the articles, or the kits when the link asks for them", async () => {
		show();
		await userEvent.click(screen.getByRole("button", { name: "Configurar" }));
		expect(await screen.findByText("artigos")).toBeInTheDocument();
		cleanup();

		show("/admin/equipamentos?config=kits");
		expect(await screen.findByText("kits")).toBeInTheDocument();
	});
});
