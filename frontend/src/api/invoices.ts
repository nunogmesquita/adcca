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
	/** ISO date (yyyy-MM-dd) after which the invoice goes overdue. */
	dueDate: string | null;
	/** The Nota de Pagamento number, e.g. "2026/7". */
	paymentNoteNumber: string | null;
	sentAt: string | null;
	paidAt: string | null;
	createdAt: string | null;
	/** How many invoice files (the certified fatura, say) are attached. */
	attachmentCount: number;
	/** The Férias edition a Férias invoice is for; null for any other invoice. */
	feriasEdition?: string | null;
}

export interface InvoiceLineItem {
	id: string | null;
	description: string;
	amount: number;
	type: string;
}

/** A Multibanco reference, MB WAY link or MB WAY request issued for an invoice. */
export interface PaymentInstrument {
	orderId: string;
	method: "MULTIBANCO" | "MBWAY_LINK" | "MBWAY_DIRECT";
	status: "PENDING" | "PAID" | "EXPIRED" | "SUPERSEDED" | "CREDITED" | "FAILED" | "REFUSED";
	amount: number;
	entity: string | null;
	reference: string | null;
	payLinkUrl: string | null;
	expiresAt: string | null;
	paidAt: string | null;
}

export interface InvoiceDetail extends InvoiceListItem {
	lineItems: InvoiceLineItem[];
	payments: PaymentInstrument[];
	/** Opens our payment page (/pagar/<token>); null when the invoice can't be paid. */
	paymentToken: string | null;
}

/** Every invoice, for the financial records table. */
export async function fetchInvoices(): Promise<InvoiceListItem[]> {
	const response = await authFetch(`${API_BASE_URL}/api/v1/admin/invoices`);
	return response.json();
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

/** Records a payment made by hand. Returns the updated invoice detail. */
export async function markInvoicePaid(invoiceId: string): Promise<InvoiceDetail> {
	const response = await authFetch(`${API_BASE_URL}/api/v1/admin/invoices/${invoiceId}/mark-paid`, {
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

export interface BatchRunResult {
	/** False before the month's payment day: nothing was run. */
	ran: boolean;
	generated: number;
	errors: number;
}

/** Issues the month's invoices still missing (from the payment day on), as the daily 08:00 job does. */
export async function runInvoiceBatch(): Promise<BatchRunResult> {
	const response = await authFetch(`${API_BASE_URL}/api/v1/admin/invoices/run-batch`, {
		method: "POST",
	});
	return response.json();
}
