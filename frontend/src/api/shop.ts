import { API_BASE_URL, publicFetch } from "./http";
import type { ShopPaymentStatus } from "./shopOrders";

/** The public Loja: its articles, and the orders of people without an account. */

export interface ShopArticle {
	id: string;
	name: string;
	description: string | null;
	price: number;
	imageUrl: string | null;
	/** Empty for an article of one size. */
	sizes: { size: string; soldOut: boolean }[];
	/** Nothing of it can be bought now. */
	soldOut: boolean;
}

export interface ShopCartLine {
	itemId: string;
	size: string | null;
	quantity: number;
}

export interface NewShopOrder {
	/** The same id returns the same order, so a repeated request never makes two. */
	clientRequestId: string;
	name: string;
	email: string;
	phone: string;
	lines: ShopCartLine[];
	/** What the buyer saw; another total is refused. */
	expectedTotal: number;
}

/** The order as whoever has its link sees it. */
export interface PublicShopOrder {
	orderNumber: string;
	status: "PENDING" | "AWAITING" | "PARTIALLY_DELIVERED" | "COMPLETED" | "CANCELLED";
	paymentStatus: ShopPaymentStatus;
	/** Unpaid and past its last day. */
	lapsed: boolean;
	/** Midnight after the last day it can be paid. */
	payableUntil: string;
	createdAt: string | null;
	paidAt: string | null;
	pickupEmailSentAt: string | null;
	/** "a***@exemplo.pt"; null once the buyer's data was erased. */
	emailHint: string | null;
	total: number;
	lines: {
		name: string;
		size: string | null;
		quantity: number;
		/** For one unit. */
		price: number;
		delivered: boolean;
		imageUrl: string | null;
	}[];
}

/** An article in the cart changed price or is no longer on sale. */
export const CART_CHANGED = "CART_CHANGED";

/** The most units of one article in an order, all sizes together. */
export const MAX_UNITS = 10;

const SHOP_URL = `${API_BASE_URL}/api/v1/shop`;

export async function fetchShopArticles(): Promise<ShopArticle[]> {
	return (await publicFetch(`${SHOP_URL}/articles`)).json();
}

export async function fetchShopArticle(id: string): Promise<ShopArticle> {
	return (await publicFetch(`${SHOP_URL}/articles/${encodeURIComponent(id)}`)).json();
}

export async function placeShopOrder(
	order: NewShopOrder,
): Promise<{ token: string; orderNumber: string }> {
	const response = await publicFetch(`${SHOP_URL}/orders`, {
		method: "POST",
		body: JSON.stringify(order),
	});
	return response.json();
}

export async function fetchPublicShopOrder(token: string): Promise<PublicShopOrder> {
	return (await publicFetch(`${SHOP_URL}/orders/${encodeURIComponent(token)}`)).json();
}
