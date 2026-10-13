import { authFetch } from "./authFetch";
import { API_BASE_URL } from "./http";

export interface InvoiceListItem {
	id: string;
	parentId: string;
	parentName: string;
	parentEmail: string;
	referenceMonth: string;
	grossAmount: number;
	creditApplied: number;
	netAmount: number;
	status: string;
	payLinkUrl: string | null;
	sentAt: string | null;
	paidAt: string | null;
	createdAt: string | null;
}

export interface InvoiceLineItem {
	id: string | null;
	description: string;
	amount: number;
	type: string;
}

export interface InvoiceDetail extends InvoiceListItem {
	lineItems: InvoiceLineItem[];
}

export async function fetchInvoicesByParent(parentId: string): Promise<InvoiceListItem[]> {
	const response = await authFetch(`${API_BASE_URL}/api/v1/admin/invoices?parentId=${parentId}`);
	return response.json();
}

export async function fetchInvoiceDetail(invoiceId: string): Promise<InvoiceDetail> {
	const response = await authFetch(`${API_BASE_URL}/api/v1/admin/invoices/${invoiceId}`);
	return response.json();
}

export async function resendInvoiceEmail(invoiceId: string): Promise<void> {
	await authFetch(`${API_BASE_URL}/api/v1/admin/invoices/${invoiceId}/resend`, {
		method: "POST",
	});
}

export interface ReminderResult {
	sent: number;
	skipped: number;
	failed: number;
}

/** Sends a payment reminder for a single unpaid invoice. */
export async function remindInvoice(invoiceId: string): Promise<ReminderResult> {
	const response = await authFetch(`${API_BASE_URL}/api/v1/admin/invoices/${invoiceId}/remind`, {
		method: "POST",
	});
	return response.json();
}

/** Sends payment reminders to every parent with an unpaid (SENT / OVERDUE) invoice. */
export async function remindAllUnpaid(): Promise<ReminderResult> {
	const response = await authFetch(`${API_BASE_URL}/api/v1/admin/invoices/remind`, {
		method: "POST",
	});
	return response.json();
}

/** Cancels/voids a non-paid invoice (DRAFT/SENT/OVERDUE). Returns the updated invoice detail. */
export async function cancelInvoice(invoiceId: string): Promise<InvoiceDetail> {
	const response = await authFetch(`${API_BASE_URL}/api/v1/admin/invoices/${invoiceId}/cancel`, {
		method: "POST",
	});
	return response.json();
}
