import { API_BASE_URL, publicFetch } from "./http";

export interface ContactMessage {
	name: string;
	email: string | null;
	phone: string;
	message: string;
	subject?: string;
}

/** The public site's contact form. */
export async function sendContactMessage(message: ContactMessage): Promise<void> {
	await publicFetch(`${API_BASE_URL}/api/v1/contact`, {
		method: "POST",
		body: JSON.stringify(message),
	});
}
