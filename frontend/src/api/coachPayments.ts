import { authFetch } from "./authFetch";
import { API_BASE_URL } from "./http";

// --- Types ---

export type CoachPaymentKind = "REGULAR" | "EXTRA";

export interface CoachPayment {
	id: string;
	coachId: string | null;
	description: string;
	amount: number;
	date: string;
	isRecurring: boolean;
	recurrenceEnd: string | null;
	parentEntryId: string | null;
	kind: CoachPaymentKind;
	createdAt: string | null;
}

export interface CreateCoachPaymentRequest {
	description: string;
	amount: number;
	date: string;
	isRecurring: boolean;
	recurrenceEnd?: string | null;
}

export interface UpdateCoachPaymentRequest {
	description: string;
	amount: number;
	date: string;
	recurrenceEnd?: string | null;
}

// --- API ---

function paymentsUrl(coachId: string): string {
	return `${API_BASE_URL}/api/v1/admin/coaches/${coachId}/payments`;
}

export async function fetchCoachPayments(coachId: string): Promise<CoachPayment[]> {
	const response = await authFetch(paymentsUrl(coachId));
	return response.json();
}

export async function createCoachPayment(
	coachId: string,
	request: CreateCoachPaymentRequest,
): Promise<CoachPayment> {
	const response = await authFetch(paymentsUrl(coachId), {
		method: "POST",
		body: JSON.stringify(request),
	});
	return response.json();
}

export async function updateCoachPayment(
	coachId: string,
	paymentId: string,
	request: UpdateCoachPaymentRequest,
): Promise<CoachPayment> {
	const response = await authFetch(`${paymentsUrl(coachId)}/${paymentId}`, {
		method: "PUT",
		body: JSON.stringify(request),
	});
	return response.json();
}

export async function deleteCoachPayment(coachId: string, paymentId: string): Promise<void> {
	await authFetch(`${paymentsUrl(coachId)}/${paymentId}`, { method: "DELETE" });
}
