import { authFetch } from "./authFetch";
import { API_BASE_URL } from "./http";

export interface AssociationSettings {
	siblingDiscount: number;
	multiActivityDiscount: number;
	coachChildDiscount: number;
	siblingMultiActivityCumulative: boolean;
	siblingCoachChildCumulative: boolean;
	multiActivityCoachChildCumulative: boolean;
	paymentDayOfMonth: number;
	paymentReminderDayOfMonth: number;
	birthdayEmailEnabled: boolean;
	schedulesInfoItems: string[];
	/** Day and month on which every season ends; drives the CC-expiry alert. */
	seasonEndMonth: number;
	seasonEndDay: number;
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
