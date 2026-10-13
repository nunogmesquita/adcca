import { authFetch } from "./authFetch";
import { API_BASE_URL } from "./http";

export interface ParentCredit {
	id: string;
	parentId: string;
	amount: number;
	remaining: number;
	reason: string;
	appliedInvoiceId: string | null;
	createdAt: string | null;
}

export interface ParentBalance {
	parentId: string;
	availableBalance: number;
	credits: ParentCredit[];
}

export async function fetchParentBalance(parentId: string): Promise<ParentBalance> {
	const response = await authFetch(`${API_BASE_URL}/api/v1/admin/parents/${parentId}/credits`);
	return response.json();
}

export async function addParentCredit(
	parentId: string,
	amount: number,
	reason: string,
): Promise<ParentCredit> {
	const response = await authFetch(`${API_BASE_URL}/api/v1/admin/parents/${parentId}/credits`, {
		method: "POST",
		body: JSON.stringify({ amount, reason }),
	});
	return response.json();
}
