import type { Letter, LetterSummary, LetterTemplate } from "@/api/letters";
import { EMPTY_CONTENT } from "./letterContent";

export function letterSummary(overrides: Partial<LetterSummary> = {}): LetterSummary {
	return {
		id: "letter-1",
		subject: "Pedido de cedência do pavilhão",
		recipient: "Câmara Municipal",
		date: "2026-11-12",
		status: "DRAFT",
		templateName: "Pedido de instalações",
		updatedAt: null,
		...overrides,
	};
}

export function letterTemplate(overrides: Partial<LetterTemplate> = {}): LetterTemplate {
	return {
		id: "template-1",
		name: "Pedido de instalações",
		description: "Pedido de pavilhão para torneios.",
		content: {
			...EMPTY_CONTENT,
			subject: "Pedido de cedência",
			bodyHtml: "<p>Torneio de {{modalidade}} a {{data_evento}}</p>",
			fields: [
				{ key: "modalidade", label: "Modalidade", type: "TEXT" },
				{ key: "data_evento", label: "Data do evento", type: "DATE" },
			],
		},
		updatedAt: null,
		...overrides,
	};
}

export function letter(overrides: Partial<Letter> = {}): Letter {
	const template = letterTemplate();
	return {
		id: "letter-1",
		date: "2026-11-12",
		status: "DRAFT",
		issuedAt: null,
		templateId: template.id,
		templateName: template.name,
		content: template.content,
		fieldValues: { modalidade: "Futsal" },
		updatedAt: null,
		...overrides,
	};
}
