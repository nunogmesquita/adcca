import { describe, expect, it } from "vitest";
import type { ShopArticle } from "@/api/shop";
import {
	addToCart,
	type Cart,
	cartTotal,
	changedPrices,
	countUnits,
	parseCart,
	priceCart,
	removeFromCart,
	roomFor,
	setQuantity,
} from "./cart";

const article = (overrides: Partial<ShopArticle> = {}): ShopArticle => ({
	id: "gorro",
	name: "Gorro",
	description: null,
	price: 9.99,
	imageUrl: null,
	sizes: [
		{ size: "S", soldOut: false },
		{ size: "L", soldOut: true },
	],
	soldOut: false,
	...overrides,
});

describe("the cart", () => {
	it("joins the same article and size, and keeps other sizes apart", () => {
		let cart: Cart = [];
		cart = addToCart(cart, { itemId: "gorro", size: "S", quantity: 1 });
		cart = addToCart(cart, { itemId: "gorro", size: "S", quantity: 2 });
		cart = addToCart(cart, { itemId: "gorro", size: "M", quantity: 1 });
		expect(cart.map((l) => [l.size, l.quantity])).toEqual([
			["S", 3],
			["M", 1],
		]);
		expect(countUnits(cart)).toBe(4);
	});

	it("never holds more than ten of an article, all sizes together", () => {
		const cart = addToCart([{ itemId: "gorro", size: "S", quantity: 8 }], {
			itemId: "gorro",
			size: "M",
			quantity: 5,
		});
		expect(cart[1]?.quantity).toBe(2);
		expect(roomFor(cart, "gorro")).toBe(0);
		expect(addToCart(cart, { itemId: "gorro", size: "S", quantity: 1 })).toBe(cart);
		expect(roomFor(cart, "boné")).toBe(10);
	});

	it("changes and removes one line only", () => {
		const cart: Cart = [
			{ itemId: "gorro", size: "S", quantity: 1 },
			{ itemId: "gorro", size: "M", quantity: 1 },
		];
		expect(setQuantity(cart, "gorro", "M", 3)[1]?.quantity).toBe(3);
		expect(removeFromCart(cart, "gorro", "S")).toEqual([cart[1]]);
	});

	it("adds up to the cent, leaving out what is no longer on sale", () => {
		const lines = priceCart(
			[
				{ itemId: "gorro", size: "S", quantity: 3 },
				{ itemId: "gorro", size: "L", quantity: 1 },
				{ itemId: "gorro", size: null, quantity: 1 },
				{ itemId: "apagado", size: null, quantity: 1 },
			],
			[article()],
		);
		expect(lines.map((l) => l.onSale)).toEqual([true, false, false, false]);
		expect(cartTotal(lines)).toBe(29.97);
	});

	it("names the articles that changed price", () => {
		const cart: Cart = [
			{ itemId: "gorro", size: "S", quantity: 1 },
			{ itemId: "gorro", size: "M", quantity: 1 },
		];
		expect(changedPrices(cart, [article()], [article({ price: 12 })])).toEqual(["Gorro"]);
		expect(changedPrices(cart, [article()], [article()])).toEqual([]);
		expect(changedPrices(cart, [article()], [])).toEqual([]);
	});

	it("reads back only real lines from the device", () => {
		expect(parseCart(null)).toEqual([]);
		expect(parseCart("{broken")).toEqual([]);
		expect(parseCart('{"a":1}')).toEqual([]);
		expect(
			parseCart(
				JSON.stringify([
					{ itemId: "gorro", size: null, quantity: 99 },
					{ itemId: "gorro", size: 3, quantity: 1 },
					{ itemId: "x", size: null, quantity: -1 },
					null,
				]),
			),
		).toEqual([{ itemId: "gorro", size: null, quantity: 10 }]);
	});
});
