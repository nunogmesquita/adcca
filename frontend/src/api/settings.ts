import { authFetch } from "./authFetch";
import { API_BASE_URL } from "./http";

export interface AssociationSettings {
	siblingDiscount: number;
	multiActivityDiscount: number;
	coachChildDiscount: number;
	siblingMultiActivityCumulative: boolean;
	siblingCoachChildCumulative: boolean;
	multiActivityCoachChildCumulative: boolean;
	/** For a son or daughter of an educator of the Colégio; 0 means none. */
	educatorChildDiscount: number;
	siblingEducatorChildCumulative: boolean;
	multiActivityEducatorChildCumulative: boolean;
	coachChildEducatorChildCumulative: boolean;
	paymentDayOfMonth: number;
	/** Days from sending an invoice to its due date (Vencimento). */
	paymentDueDays: number;
	/** Days after the due date during which the Multibanco reference and MB WAY link stay valid. */
	paymentGraceDays: number;
	/** Days between reminders once an invoice is overdue. */
	paymentReminderIntervalDays: number;
	birthdayEmailEnabled: boolean;
	schedulesInfoItems: string[];
	/** Who signs a new ofício unless its template or the document says otherwise. */
}

export async function fetchSettings(): Promise<AssociationSettings> {
	const response = await authFetch(`${API_BASE_URL}/api/v1/admin/settings`);
	return response.json();
}

export async function updateSettings(request: AssociationSettings): Promise<AssociationSettings> {
	const response = await authFetch(`${API_BASE_URL}/api/v1/admin/settings`, {
		method: "PUT",
		body: JSON.stringify(request),
	});
	return response.json();
}
