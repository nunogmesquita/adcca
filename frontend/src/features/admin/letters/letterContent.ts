import type { LetterContent, LetterField } from "@/api/letters";

/** A template's or a blank document's starting content. */
export const EMPTY_CONTENT: LetterContent = {
	subject: null,
	recipient: null,
	bodyHtml: "",
	closing: "Com os melhores cumprimentos,",
	signerName: null,
	signerRole: null,
	showRecipient: true,
	showDate: true,
	showSubject: true,
	showClosing: true,
	showSignature: true,
	fields: [],
};

const PLACEHOLDER = /\{\{\s*([\p{L}\p{N}_]+)\s*\}\}/gu;

function humanize(key: string) {
	const words = key.replaceAll("_", " ");
	return words.charAt(0).toUpperCase() + words.slice(1);
}

/**
 * The blanks the text uses, in order of first appearance, the same rule the server applies: a key
 * still in the text keeps its label and type, a new one gets its name as label and Texto as type.
 */
export function detectFields(content: LetterContent): LetterField[] {
	const texts = [content.subject, content.recipient, content.closing, content.bodyHtml];
	const keys = [
		...new Set(
			texts.flatMap((text) => [...(text ?? "").matchAll(PLACEHOLDER)].map((m) => m[1] ?? "")),
		),
	];
	const known = new Map(content.fields.map((field) => [field.key, field]));
	return keys.map((key) => known.get(key) ?? { key, label: humanize(key), type: "TEXT" });
}
