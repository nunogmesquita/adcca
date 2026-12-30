import { cleanup, render, screen, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import type { EquipmentItem } from "@/api/equipment";
import { CreateEquipmentOrderForm } from "./CreateEquipmentOrderForm";

const tomas = { id: "a1", name: "Tomás Silva", birthDate: "2015-05-10" };
const rui = { id: "c1", name: "Rui Sá", fullName: "Rui Costa Sá", email: null, active: true };
const bag: EquipmentItem = {
	id: "bag",
	name: "Mochila",
	category: "Extra",
	sport: null,
	level: null,
	price: 20,
	sortOrder: 0,
	imageUrl: null,
	imageDocumentId: null,
	availableSizes: null,
	active: true,
};

vi.mock("@/api/athletes", () => ({ searchAthletesAdmin: vi.fn(async () => [tomas]) }));
vi.mock("@/api/coaches", () => ({ fetchCoaches: vi.fn(async () => [rui]) }));
// Only the catalogue is stubbed: which endpoint an order goes to is what these tests check.
vi.mock("@/api/equipment", async (importOriginal) => ({
	...(await importOriginal<typeof import("@/api/equipment")>()),
	fetchEquipmentItems: vi.fn(async () => [bag]),
	fetchEquipmentItemsForAthlete: vi.fn(async () => ({ kits: [], extras: [bag] })),
	fetchKitGroups: vi.fn(async () => []),
}));

const request = vi.fn();

beforeEach(() => {
	request.mockReset().mockResolvedValue(Response.json({ id: "o1" }, { status: 201 }));
	vi.stubGlobal("fetch", request);
});

afterEach(() => {
	cleanup();
	vi.unstubAllGlobals();
});

function show() {
	const onSave = vi.fn();
	render(<CreateEquipmentOrderForm onSave={onSave} onCancel={vi.fn()} />);
	return onSave;
}

describe("CreateEquipmentOrderForm recipient", () => {
	it("searches athletes and coaches the same way, each ending in a card to change", async () => {
		show();

		await userEvent.type(screen.getByRole("combobox"), "silva");
		await userEvent.click(await screen.findByText("Tomás Silva"));
		expect(screen.getByRole("button", { name: "Alterar" })).toBeInTheDocument();

		await userEvent.click(screen.getByRole("radio", { name: "Treinador" }));
		expect(screen.queryByText("Tomás Silva")).not.toBeInTheDocument();
		await userEvent.type(screen.getByRole("combobox"), "costa");
		await userEvent.click(await screen.findByText("Rui Sá"));
		expect(screen.getByRole("button", { name: "Alterar" })).toBeInTheDocument();
	});

	it("keeps a plain text field for another recipient", async () => {
		show();

		await userEvent.click(screen.getByRole("radio", { name: "Outro" }));

		expect(screen.queryByRole("combobox")).not.toBeInTheDocument();
		expect(screen.getByLabelText("Nome do destinatário")).toBeInTheDocument();
	});
});

describe("CreateEquipmentOrderForm order", () => {
	/** Orders one bag and returns the call made to the server. */
	async function orderBag() {
		const stepper = await screen.findByRole("group", { name: "Mochila" });
		await userEvent.click(within(stepper).getAllByRole("button")[1]!);
		await userEvent.click(screen.getByRole("button", { name: "Criar encomenda" }));
		await userEvent.click(await screen.findByRole("button", { name: "Confirmar" }));
		await vi.waitFor(() => expect(request).toHaveBeenCalledOnce());
		const [url, init] = request.mock.calls[0]!;
		return { url, method: init.method, body: JSON.parse(init.body) };
	}

	// The parents' endpoint wants an emailed code and only takes athletes: it refuses all of these.
	it.each([
		{
			recipient: "an athlete",
			choose: async () => {
				await userEvent.type(screen.getByRole("combobox"), "silva");
				await userEvent.click(await screen.findByText("Tomás Silva"));
			},
			sent: { athleteId: "a1" },
		},
		{
			recipient: "a coach",
			choose: async () => {
				await userEvent.click(screen.getByRole("radio", { name: "Treinador" }));
				await userEvent.type(screen.getByRole("combobox"), "costa");
				await userEvent.click(await screen.findByText("Rui Sá"));
			},
			sent: { coachId: "c1" },
		},
		{
			recipient: "someone else",
			choose: async () => {
				await userEvent.click(screen.getByRole("radio", { name: "Outro" }));
				await userEvent.type(screen.getByLabelText("Nome do destinatário"), "Ana Sousa");
			},
			sent: { recipientName: "Ana Sousa" },
		},
	])("sends an order for $recipient to the admin endpoint and opens it", async (row) => {
		const onSave = show();
		await row.choose();

		const call = await orderBag();

		expect(call.url).toMatch(/\/api\/v1\/admin\/equipment\/orders$/);
		expect(call.method).toBe("POST");
		expect(call.body).toEqual({
			...row.sent,
			kits: [],
			items: [{ itemId: "bag", quantity: 1, size: null }],
		});
		expect(onSave).toHaveBeenCalledWith("o1");
	});
});
