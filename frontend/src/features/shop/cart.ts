import { MAX_UNITS, type ShopArticle, type ShopCartLine } from "@/api/shop";

/** The cart: ids, sizes and quantities only. Prices always come from the articles as they are now. */
export type Cart = readonly ShopCartLine[];

const sameLine = (a: ShopCartLine, itemId: string, size: string | null) =>
	a.itemId === itemId && a.size === size;

/** How many more units of an article fit in the order, all its sizes together. */
export function roomFor(cart: Cart, itemId: string): number {
	const inCart = cart.filter((l) => l.itemId === itemId).reduce((sum, l) => sum + l.quantity, 0);
	return Math.max(0, MAX_UNITS - inCart);
}

export function addToCart(cart: Cart, line: ShopCartLine): Cart {
	const quantity = Math.min(line.quantity, roomFor(cart, line.itemId));
	if (quantity === 0) return cart;
	const existing = cart.find((l) => sameLine(l, line.itemId, line.size));
	if (!existing) return [...cart, { ...line, quantity }];
	return cart.map((l) => (l === existing ? { ...l, quantity: l.quantity + quantity } : l));
}

export function setQuantity(
	cart: Cart,
	itemId: string,
	size: string | null,
	quantity: number,
): Cart {
	return cart.map((l) => (sameLine(l, itemId, size) ? { ...l, quantity } : l));
}

export function removeFromCart(cart: Cart, itemId: string, size: string | null): Cart {
	return cart.filter((l) => !sameLine(l, itemId, size));
}

export function countUnits(cart: Cart): number {
	return cart.reduce((sum, l) => sum + l.quantity, 0);
}

export interface PricedLine extends ShopCartLine {
	/** Null when the article left the Loja. */
	readonly article: ShopArticle | null;
	/** Still on sale, in this size. */
	readonly onSale: boolean;
}

export function priceCart(cart: Cart, articles: readonly ShopArticle[]): PricedLine[] {
	return cart.map((line) => {
		const article = articles.find((a) => a.id === line.itemId) ?? null;
		return { ...line, article, onSale: article !== null && isOnSale(article, line.size) };
	});
}

function isOnSale(article: ShopArticle, size: string | null): boolean {
	if (article.soldOut) return false;
	if (article.sizes.length === 0) return size === null;
	return article.sizes.some((s) => s.size === size && !s.soldOut);
}

/** In whole cents while adding, so 3 × 9,99 € is exactly what the server gets. */
export function cartTotal(lines: readonly PricedLine[]): number {
	const cents = lines
		.filter((l) => l.onSale)
		.reduce((sum, l) => sum + Math.round((l.article?.price ?? 0) * 100) * l.quantity, 0);
	return cents / 100;
}

/** Names of the articles in the cart that cost something else than before. */
export function changedPrices(
	cart: Cart,
	before: readonly ShopArticle[],
	after: readonly ShopArticle[],
): string[] {
	const ids = [...new Set(cart.map((l) => l.itemId))];
	return ids.flatMap((id) => {
		const old = before.find((a) => a.id === id);
		const current = after.find((a) => a.id === id);
		return old && current && old.price !== current.price ? [current.name] : [];
	});
}

/** What was saved on the device, dropping anything that isn't a cart line. */
export function parseCart(saved: string | null): Cart {
	try {
		const value: unknown = JSON.parse(saved ?? "[]");
		if (!Array.isArray(value)) return [];
		return value.filter(isCartLine).reduce<Cart>(addToCart, []);
	} catch {
		return [];
	}
}

function isCartLine(value: unknown): value is ShopCartLine {
	if (!value || typeof value !== "object") return false;
	const { itemId, size, quantity } = value as Record<string, unknown>;
	return (
		typeof itemId === "string" &&
		(size === null || typeof size === "string") &&
		Number.isInteger(quantity) &&
		(quantity as number) > 0
	);
}
