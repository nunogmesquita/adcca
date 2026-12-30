import { authFetch } from "./authFetch";
import { API_BASE_URL, withQuery } from "./http";

/** Which summer camp a refund is for. */
export type CampKind = "FERIAS" | "COLONIAS";

/** Money owed back by hand for a Férias booking or a Colónias place. */
export interface CampRefund {
	id: string;
	kind: CampKind;
	enrollmentId: string;
	childName: string;
	parentName: string;
	editionId: string;
	editionName: string;
	amount: number;
	reason: string;
	createdAt: string | null;
	refundedAt: string | null;
}

/** Refunds still to make by hand: all, one camp's, or one edition's. */
export async function fetchCampRefunds(kind?: CampKind, editionId?: string): Promise<CampRefund[]> {
	const response = await authFetch(
		withQuery(`${API_BASE_URL}/api/v1/admin/camp-refunds`, { kind, editionId }),
	);
	return response.json();
}

export async function markCampRefunded(id: string): Promise<CampRefund> {
	const response = await authFetch(`${API_BASE_URL}/api/v1/admin/camp-refunds/${id}/done`, {
		method: "PUT",
	});
	return response.json();
}

/** The admin page of the place a refund is for. */
export function campEnrollmentPath(kind: string, enrollmentId: string): string {
	return kind === "COLONIAS"
		? `/admin/colonias/${enrollmentId}`
		: `/admin/ferias-desportivas/${enrollmentId}`;
}
