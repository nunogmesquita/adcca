import { API_BASE_URL, publicFetch } from "./http";

/** Our payment page: whoever has the link can open it, so its answers name no one. */

export type PaymentKind = "INVOICE" | "FERIAS" | "SHOP";

export interface PaymentLine {
	name: string;
	size: string | null;
	quantity: number;
	/** For one unit. */
	price: number;
}

export interface MbwayAttempt {
	state: "WAITING" | "REFUSED" | "EXPIRED" | "FAILED";
	expiresAt: string;
	/** The last digits of the number that was asked. */
	phoneEnd: string | null;
}

export interface MultibancoReference {
	entity: string;
	reference: string;
	amount: number;
	/** Midnight after the last day it can be paid. */
	expiresAt: string;
}

export interface Payment {
	kind: PaymentKind;
	/** The invoice's month (yyyy-MM), the Férias edition's name or the Loja order's number. */
	subject: string;
	amount: number;
	state: "OPEN" | "PAID" | "CLOSED";
	dueDate: string | null;
	paidAt: string | null;
	/** What was bought, for a Loja order. */
	lines: PaymentLine[];
	/** False while payments are switched off. */
	available: boolean;
	/** The server's clock, which the countdown follows. */
	now: string;
	/** The last MB WAY request, while the payment is open. */
	mbway: MbwayAttempt | null;
	/** The reference that can be paid now, if one was issued. */
	multibanco: MultibancoReference | null;
}

/** The amount or the state on the payer's screen is no longer right. */
export const PAYMENT_CHANGED = "PAYMENT_CHANGED";
/** Another request is still waiting on a phone. */
export const MBWAY_WAITING = "MBWAY_WAITING";

const pageUrl = (token: string) => `${API_BASE_URL}/api/v1/pay/${encodeURIComponent(token)}`;

export async function fetchPayment(token: string): Promise<Payment> {
	return (await publicFetch(pageUrl(token))).json();
}

/** Asks [phone] to accept the payment. [amount] is what the payer saw; another one is refused. */
export async function payByMbway(token: string, phone: string, amount: number): Promise<Payment> {
	const response = await publicFetch(`${pageUrl(token)}/mbway`, {
		method: "POST",
		body: JSON.stringify({ phone, amount }),
	});
	return response.json();
}

export async function payByMultibanco(token: string, amount: number): Promise<Payment> {
	const response = await publicFetch(`${pageUrl(token)}/multibanco`, {
		method: "POST",
		body: JSON.stringify({ amount }),
	});
	return response.json();
}
