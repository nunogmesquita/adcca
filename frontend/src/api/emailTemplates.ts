import { API_BASE_URL, authFetch } from "./authFetch";

export interface EmailTemplate {
	id: string;
	templateKey: string;
	subject: string;
	bodyHtml: string;
	updatedAt: string | null;
}

export async function fetchEmailTemplates(): Promise<EmailTemplate[]> {
	const response = await authFetch(`${API_BASE_URL}/api/v1/admin/email-templates`);
	return response.json();
}

export async function updateEmailTemplate(
	id: string,
	subject: string,
	bodyHtml: string,
): Promise<EmailTemplate> {
	const response = await authFetch(`${API_BASE_URL}/api/v1/admin/email-templates/${id}`, {
		method: "PUT",
		body: JSON.stringify({ subject, bodyHtml }),
	});
	return response.json();
}
