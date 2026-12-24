import { authFetch } from "./authFetch";
import type { PickupEmailResult } from "./equipment";
import { API_BASE_URL } from "./http";
import type { PaymentInstrument } from "./invoices";

/** The orders placed by the public in the Loja, as the admin handles them. */

export type ShopPaymentStatus = "UNPAID" | "PAID" | "REFUND_DUE" | "REFUNDED";

export interface ShopOrderLine {
	itemId: string;
	name: string;
	size: string | null;
	quantity: number;
	price: number;
	delivered: boolean;
	deliveredOn: string | null;
	imageUrl: string | null;
	/** The sizes this line can change to; empty when it has none or the article is gone. */
	availableSizes: string[];
}

export interface ShopOrder {
	id: string;
	/** "L-0001". */
	orderNumber: string;
	/** Name, email and phone are null once erased. */
	buyerName: string | null;
	buyerEmail: string | null;
	buyerPhone: string | null;
	items: ShopOrderLine[];
	totalAmount: number;
	status: string;
	paymentStatus: ShopPaymentStatus;
	/** Unpaid and past its last day: it can no longer be paid. */
	lapsed: boolean;
	expiresAt: string;
	paidAt: string | null;
	pickupEmailSentAt: string | null;
	erased: boolean;
	createdAt: string | null;
}

/** Money to give back by hand; [refundedAt] is null until it was. */
export interface ShopRefund {
	id: string;
	source: "CANCELLATION" | "RETURN" | "EXTRA_PAYMENT";
	amount: number;
	reason: string;
	createdAt: string | null;
	refundedAt: string | null;
}

export interface ShopOrderDetail {
	order: ShopOrder;
	refunds: ShopRefund[];
	payments: PaymentInstrument[];
	/** How much of the payment a return can still give back. */
	refundable: number;
}

export interface ShopContact {
	name: string;
	email: string;
	phone: string;
}

const BASE = `${API_BASE_URL}/api/v1/admin/shop`;

async function send<T>(method: "PUT" | "POST", path: string, body?: unknown): Promise<T> {
	const response = await authFetch(`${BASE}${path}`, {
		method,
		...(body === undefined ? {} : { body: JSON.stringify(body) }),
	});
	return response.json();
}

export async function fetchShopOrders(): Promise<ShopOrder[]> {
	return (await authFetch(`${BASE}/orders`)).json();
}

export async function fetchShopOrder(id: string): Promise<ShopOrderDetail> {
	return (await authFetch(`${BASE}/orders/${id}`)).json();
}

/** Cancelling owes the buyer their money back and tells them by email; it can't be undone. */
export function updateShopOrderStatus(id: string, status: string): Promise<ShopOrderDetail> {
	return send("PUT", `/orders/${id}/status`, { status });
}

export function bulkUpdateShopOrders(ids: string[], status: string): Promise<ShopOrder[]> {
	return send("PUT", "/orders/bulk-status", { ids, status });
}

export function setShopOrderLinesDelivered(
	id: string,
	lineIndexes: number[],
	delivered: boolean,
): Promise<ShopOrderDetail> {
	return send("PUT", `/orders/${id}/lines/delivered`, { lineIndexes, delivered });
}

export function changeShopOrderLineSize(
	id: string,
	lineIndex: number,
	size: string,
): Promise<ShopOrderDetail> {
	return send("PUT", `/orders/${id}/lines/${lineIndex}/size`, { size });
}

/** Corrects the buyer's contacts; a new email is sent the order's last message again. */
export function updateShopOrderContact(id: string, contact: ShopContact): Promise<ShopOrderDetail> {
	return send("PUT", `/orders/${id}/contact`, contact);
}

/** Records something the buyer brought back: [amount] is then owed to them. */
export function recordShopReturn(
	id: string,
	amount: number,
	reason: string,
): Promise<ShopOrderDetail> {
	return send("POST", `/orders/${id}/returns`, { amount, reason });
}

/** The money of [refundId] was given back. */
export function markShopRefundDone(refundId: string): Promise<ShopOrderDetail> {
	return send("PUT", `/refunds/${refundId}/done`);
}

/** Erases the buyer's name, email and phone for good. */
export function eraseShopOrderBuyer(id: string): Promise<ShopOrderDetail> {
	return send("POST", `/orders/${id}/erase-personal-data`);
}

export function sendShopPickupEmail(
	id: string,
	lineIndexes?: number[],
): Promise<PickupEmailResult> {
	return send("POST", `/orders/${id}/pickup-email`, lineIndexes && { lineIndexes });
}

export function sendShopPickupEmails(ids: string[]): Promise<PickupEmailResult> {
	return send("POST", "/orders/pickup-email", { ids });
}
