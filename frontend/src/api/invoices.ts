import { API_BASE_URL, authFetch } from "./authFetch";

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
