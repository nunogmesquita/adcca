import { authFetch } from "./authFetch";
import { API_BASE_URL } from "./http";

const LETTERS = `${API_BASE_URL}/api/v1/admin/letters`;
const TEMPLATES = `${API_BASE_URL}/api/v1/admin/letter-templates`;

export type LetterFieldType = "TEXT" | "DATE" | "LONG_TEXT";
export type LetterStatus = "DRAFT" | "ISSUED";

/** A blank written as {{key}} in an ofício's text. */
export interface LetterField {
	key: string;
	label: string;
	type: LetterFieldType;
}

/** What an ofício says; templates and documents share it. */
export interface LetterContent {
	subject: string | null;
	recipient: string | null;
	bodyHtml: string;
	closing: string | null;
	/** Null means the default signer from Configurações. */
	signerName: string | null;
	signerRole: string | null;
	showRecipient: boolean;
	showDate: boolean;
	showSubject: boolean;
	showClosing: boolean;
	showSignature: boolean;
	fields: LetterField[];
}

export interface LetterTemplate {
	id: string;
	name: string;
	description: string | null;
	content: LetterContent;
	updatedAt: string | null;
}

export interface LetterTemplateRequest {
	name: string;
	description: string | null;
	content: LetterContent;
}

export interface LetterSummary {
	id: string;
	/** The subject with its blanks filled. */
	subject: string | null;
	/** The recipient's first line. */
	recipient: string | null;
	date: string;
	status: LetterStatus;
	templateName: string | null;
	updatedAt: string | null;
}

export interface Letter {
	id: string;
	date: string;
	status: LetterStatus;
	issuedAt: string | null;
	templateId: string | null;
	templateName: string | null;
	content: LetterContent;
	fieldValues: Record<string, string>;
	updatedAt: string | null;
}

export interface LetterDraft {
	date: string;
	content: LetterContent;
	fieldValues: Record<string, string>;
}

const json = (body: unknown) => ({ body: JSON.stringify(body) });

export async function fetchLetters(): Promise<LetterSummary[]> {
	return (await authFetch(LETTERS)).json();
}

export async function fetchLetter(id: string): Promise<Letter> {
	return (await authFetch(`${LETTERS}/${id}`)).json();
}

/** A new draft dated today; blank, or with a copy of the template's content. */
export async function createLetter(templateId: string | null): Promise<Letter> {
	return (await authFetch(LETTERS, { method: "POST", ...json({ templateId }) })).json();
}

export async function updateLetter(id: string, draft: LetterDraft): Promise<Letter> {
	return (await authFetch(`${LETTERS}/${id}`, { method: "PUT", ...json(draft) })).json();
}

export async function issueLetter(id: string): Promise<Letter> {
	return (await authFetch(`${LETTERS}/${id}/issue`, { method: "POST" })).json();
}

export async function duplicateLetter(id: string): Promise<Letter> {
	return (await authFetch(`${LETTERS}/${id}/duplicate`, { method: "POST" })).json();
}

export async function deleteLetter(id: string): Promise<void> {
	await authFetch(`${LETTERS}/${id}`, { method: "DELETE" });
}

export async function fetchLetterPdf(id: string): Promise<Blob> {
	return (await authFetch(`${LETTERS}/${id}/pdf`)).blob();
}

/** The PDF of the form as it stands, without saving it. */
export async function previewLetterPdf(draft: LetterDraft, signal?: AbortSignal): Promise<Blob> {
	return (await authFetch(`${LETTERS}/preview`, { method: "POST", signal, ...json(draft) })).blob();
}

export async function fetchLetterTemplates(): Promise<LetterTemplate[]> {
	return (await authFetch(TEMPLATES)).json();
}

export async function fetchLetterTemplate(id: string): Promise<LetterTemplate> {
	return (await authFetch(`${TEMPLATES}/${id}`)).json();
}

export async function createLetterTemplate(
	request: LetterTemplateRequest,
): Promise<LetterTemplate> {
	return (await authFetch(TEMPLATES, { method: "POST", ...json(request) })).json();
}

export async function updateLetterTemplate(
	id: string,
	request: LetterTemplateRequest,
): Promise<LetterTemplate> {
	return (await authFetch(`${TEMPLATES}/${id}`, { method: "PUT", ...json(request) })).json();
}

export async function deleteLetterTemplate(id: string): Promise<void> {
	await authFetch(`${TEMPLATES}/${id}`, { method: "DELETE" });
}

/** `assunto-AAAA-MM-DD.pdf`, ASCII only, like the server's name for it. */
export function letterFileName(subject: string | null, date: string): string {
	const slug =
		(subject ?? "")
			.normalize("NFD")
			.replace(/\p{M}+/gu, "")
			.toLowerCase()
			.replace(/[^a-z0-9]+/g, "-")
			.replace(/^-+|-+$/g, "")
			.slice(0, 80)
			.replace(/-+$/, "") || "oficio";
	return `${slug}-${date}.pdf`;
}
