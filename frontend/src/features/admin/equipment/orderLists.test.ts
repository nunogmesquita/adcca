import { describe, expect, it } from "vitest";
import {
	itemName,
	orderedText,
	orderStatusGroups,
	orderStatusOptions,
	ordersTotal,
	recipientOf,
} from "./orderLists";

describe("orderLists", () => {
	it("folds the sections with nothing left to do", () => {
		expect(orderStatusGroups.map((g) => [g.label, g.tone, g.collapsed])).toEqual([
			["Registada", "warning", false],
			["À espera do fornecedor", "warning", false],
			["Entregue em parte", "warning", false],
			["Concluída", "success", true],
			["Cancelada", "neutral", true],
		]);
	});

	it("offers every status to filter by", () => {
		expect(orderStatusOptions.map((o) => o.value)).toEqual(orderStatusGroups.map((g) => g.key));
	});

	it("says what was ordered, with the size when there is one", () => {
		expect(
			orderedText([
				{ name: "Camisola", size: "M", quantity: 2 },
				{ name: "Mochila", size: null, quantity: 1 },
			]),
		).toBe("Camisola (M) x2, Mochila x1");
		expect(itemName({ name: "Mochila" })).toBe("Mochila");
	});

	it("adds up what the orders come to", () => {
		expect(ordersTotal([{ totalAmount: 10.5 }, { totalAmount: 20 }])).toBe("30,50\u00a0€");
	});

	it("names who an order is for", () => {
		const order = { athleteName: null, coachName: null, recipientName: null };
		expect(recipientOf({ ...order, athleteName: "Ana Sá", coachName: "Rui Sá" })).toBe("Ana Sá");
		expect(recipientOf({ ...order, coachName: "Rui Sá" })).toBe("Rui Sá");
		expect(recipientOf({ ...order, recipientName: "Escola" })).toBe("Escola");
		expect(recipientOf(order)).toBe("—");
	});
});
