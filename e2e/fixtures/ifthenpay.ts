import { createHmac, randomInt } from "node:crypto";
import { type APIRequestContext, expect } from "@playwright/test";
import { sql } from "./backend";

/** What ifthenpay sends back, here on behalf of the fake in fake-ifthenpay.mjs. */

const API_URL = process.env.E2E_API_URL ?? "http://localhost:8080";
/** From the backend's application-local.yaml. */
const MBWAY_KEY = "test-mbway-key";
const ANTI_PHISHING_KEY = "test-apk";

/** A mobile number of its own: the backend stops asking a number that got several requests in half an hour. */
export function freshPhone(): string {
	return `91${randomInt(10_000_000).toString().padStart(7, "0")}`;
}

interface Instrument {
	readonly orderId: string;
	readonly requestId: string;
	readonly amount: string;
}

/** The last [method] issued for what [token] (of /pagar/<token>) pays. */
function lastInstrument(token: string, method: "MBWAY_DIRECT" | "MULTIBANCO"): Instrument {
	const [orderId, requestId, amount] = sql(`
		SELECT t.order_id || '|' || t.request_id || '|' || t.amount FROM ifthenpay_transactions t
		LEFT JOIN invoices i ON i.id = t.invoice_id
		LEFT JOIN shop_orders o ON o.id = t.shop_order_id
		WHERE '${token}' IN (i.payment_token, o.access_token) AND t.method = '${method}'
		ORDER BY t.created_at DESC LIMIT 1
	`)
		.trim()
		.split("|") as [string, string, string];
	return { orderId, requestId, amount };
}

/** The signed result of the MB WAY request waiting on [token]: the payer accepted or refused it. */
export async function answerMbway(
	request: APIRequestContext,
	token: string,
	answer: "ACCEPTED" | "REFUSED",
): Promise<void> {
	const { orderId, requestId, amount } = lastInstrument(token, "MBWAY_DIRECT");
	const signature = createHmac("sha256", MBWAY_KEY).update(`${orderId}${amount}${requestId}`);
	const response = await request.post(`${API_URL}/api/v1/webhooks/ifthenpay/mbway/${orderId}`, {
		headers: { "X-Ifthenpay-Signature": signature.digest("hex") },
		data: { RequestId: requestId, Status: answer === "ACCEPTED" ? "000" : "020" },
	});
	expect(response.status()).toBe(200);
}

/** The callback after the reference of [token] was paid at a cash machine. */
export async function payReference(request: APIRequestContext, token: string): Promise<void> {
	const { orderId, requestId, amount } = lastInstrument(token, "MULTIBANCO");
	const response = await request.get(`${API_URL}/api/v1/webhooks/ifthenpay`, {
		params: { key: ANTI_PHISHING_KEY, orderId, amount, requestId, payment_method: "MB" },
	});
	expect(response.status()).toBe(200);
}
