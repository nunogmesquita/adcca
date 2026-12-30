import { cleanup, render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { afterEach, describe, expect, it, vi } from "vitest";
import type { EquipmentItem, KitGroupResponse } from "@/api/equipment";
import { EquipmentKitForm } from "./EquipmentKitForm";

afterEach(cleanup);

function item(id: string, name: string, price: number, active = true): EquipmentItem {
	return {
		id,
		name,
		category: "Kit",
		sport: null,
		level: null,
		price,
		sortOrder: 0,
		imageUrl: null,
		imageDocumentId: null,
		availableSizes: null,
		active,
	};
}

const shirt = item("shirt", "Camisola", 25);
const shorts = item("shorts", "Calções", 15);
const retired = item("old", "Camisola antiga", 20, false);

function show(kit: KitGroupResponse | null = null, items = [shirt, shorts, retired]) {
	const onSave = vi.fn();
	render(
		<EquipmentKitForm
			kit={kit}
			items={items}
			saving={false}
			error={null}
			onSave={onSave}
			onCancel={vi.fn()}
		/>,
	);
	return { onSave };
}

const price = () => screen.getByLabelText(/^Preço do kit/) as HTMLInputElement;

describe("EquipmentKitForm", () => {
	it("asks for no sport and offers every active item, even ones that sit in other kits", () => {
		show();

		expect(screen.queryByLabelText("Modalidade")).not.toBeInTheDocument();
		expect(screen.getByText("Camisola")).toBeInTheDocument();
		expect(screen.getByText("Calções")).toBeInTheDocument();
		expect(screen.queryByText("Camisola antiga")).not.toBeInTheDocument();
	});

	it("prefills the price with the sum of the selected items and follows it until edited", async () => {
		show();

		await userEvent.click(screen.getByText("Camisola"));
		expect(price().value).toBe("25.00");
		expect(screen.getByText("Soma dos artigos: 25,00 €")).toBeInTheDocument();

		await userEvent.click(screen.getByText("Calções"));
		expect(price().value).toBe("40.00");

		await userEvent.clear(price());
		await userEvent.type(price(), "35");
		await userEvent.click(screen.getByText("Calções"));
		expect(price().value).toBe("35");
		expect(screen.getByText("Soma dos artigos: 25,00 €")).toBeInTheDocument();
	});

	it("warns when the price is above the sum of the items, and still saves", async () => {
		const { onSave } = show();
		await userEvent.type(screen.getByLabelText(/^Nome do kit/), "Futsal");
		await userEvent.click(screen.getByText("Camisola"));
		expect(screen.queryByRole("alert")).not.toBeInTheDocument();

		await userEvent.clear(price());
		await userEvent.type(price(), "30");
		expect(screen.getByRole("alert")).toHaveTextContent("superior à soma dos artigos");

		await userEvent.click(screen.getByText("Guardar"));
		expect(onSave).toHaveBeenCalledWith({
			name: "Futsal",
			price: 30,
			itemIds: ["shirt"],
			itemQuantities: {},
		});
	});

	it("needs a price to save", async () => {
		const { onSave } = show();
		await userEvent.type(screen.getByLabelText(/^Nome do kit/), "Futsal");
		await userEvent.click(screen.getByText("Camisola"));
		await userEvent.clear(price());

		expect(screen.getByText("Guardar")).toBeDisabled();
		expect(onSave).not.toHaveBeenCalled();
	});

	it("keeps the saved price of an existing kit", () => {
		show({
			name: "Futsal",
			price: 33,
			itemIds: ["shirt", "shorts"],
			itemQuantities: {},
			itemsTotal: 40,
			activities: [],
		});

		expect(price().value).toBe("33");
	});

	it("holds one of an item until the admin raises it, and saves the counts above one", async () => {
		const { onSave } = show();
		await userEvent.type(screen.getByLabelText(/^Nome do kit/), "Futsal");
		await userEvent.click(screen.getByText("Camisola"));
		await userEvent.click(screen.getByText("Calções"));
		expect(screen.getByText("Soma dos artigos: 40,00 €")).toBeInTheDocument();

		await userEvent.click(screen.getByRole("button", { name: "Aumentar Camisola" }));

		// two shirts and the shorts
		expect(screen.getByText("Soma dos artigos: 65,00 €")).toBeInTheDocument();
		await userEvent.clear(price());
		await userEvent.type(price(), "60");
		await userEvent.click(screen.getByText("Guardar"));
		expect(onSave).toHaveBeenCalledWith({
			name: "Futsal",
			price: 60,
			itemIds: ["shirt", "shorts"],
			itemQuantities: { shirt: 2 },
		});
	});

	it("shows the counts of an existing kit", () => {
		show({
			name: "Futsal",
			price: 33,
			itemIds: ["shirt", "shorts"],
			itemQuantities: { shirt: 2 },
			itemsTotal: 65,
			activities: [],
		});

		expect(screen.getByText("Soma dos artigos: 65,00 €")).toBeInTheDocument();
	});
});
