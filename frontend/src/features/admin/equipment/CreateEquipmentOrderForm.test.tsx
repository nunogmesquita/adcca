import { cleanup, render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { afterEach, describe, expect, it, vi } from "vitest";
import { CreateEquipmentOrderForm } from "./CreateEquipmentOrderForm";

const tomas = { id: "a1", name: "Tomás Silva", birthDate: "2015-05-10" };
const rui = { id: "c1", name: "Rui Sá", fullName: "Rui Costa Sá", email: null, active: true };

vi.mock("@/api/athletes", () => ({ searchAthletesAdmin: vi.fn(async () => [tomas]) }));
vi.mock("@/api/coaches", () => ({ fetchCoaches: vi.fn(async () => [rui]) }));
vi.mock("@/api/equipment", () => ({
	fetchEquipmentItems: vi.fn(async () => []),
	fetchKitGroups: vi.fn(async () => []),
	submitEquipmentOrder: vi.fn(),
}));

afterEach(cleanup);

function show() {
	render(<CreateEquipmentOrderForm onSave={vi.fn()} onCancel={vi.fn()} />);
}

describe("CreateEquipmentOrderForm recipient", () => {
	it("searches athletes and coaches the same way, each ending in a card to change", async () => {
		show();

		await userEvent.type(screen.getByRole("combobox"), "silva");
		await userEvent.click(await screen.findByText("Tomás Silva"));
		expect(screen.getByRole("button", { name: "Alterar" })).toBeInTheDocument();

		await userEvent.click(screen.getByRole("button", { name: "Treinador" }));
		expect(screen.queryByText("Tomás Silva")).not.toBeInTheDocument();
		await userEvent.type(screen.getByRole("combobox"), "costa");
		await userEvent.click(await screen.findByText("Rui Sá"));
		expect(screen.getByRole("button", { name: "Alterar" })).toBeInTheDocument();
	});

	it("keeps a plain text field for another recipient", async () => {
		show();

		await userEvent.click(screen.getByRole("button", { name: "Outro" }));

		expect(screen.queryByRole("combobox")).not.toBeInTheDocument();
		expect(screen.getByLabelText("Nome do destinatário")).toBeInTheDocument();
	});
});
