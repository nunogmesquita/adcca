import { t } from "@/i18n";

/** Which identity document a person's number belongs to; the API names it `idDocumentType`. */
export type IdDocumentType = "CITIZEN_CARD" | "RESIDENCE_PERMIT" | "PASSPORT";

export const ID_DOCUMENT_TYPES: readonly IdDocumentType[] = [
	"CITIZEN_CARD",
	"RESIDENCE_PERMIT",
	"PASSPORT",
];

/** A document as stored, to tell a number already on file from one typed now. */
export interface IdDocumentValue {
	readonly type: IdDocumentType;
	readonly number: string;
}

const CITIZEN_CARD = /^\d{8}\s?[A-Z0-9]\s?[A-Z0-9]{2}\s?[A-Z0-9]$/;
const RESIDENCE_PERMIT = /^[A-Z0-9]{6,12}$/;
const PASSPORT = /^[A-Z0-9]{6,9}$/;

/** Room for the two spaces people type in a CC ("14851222 4 ZX4"); the others are shorter. */
export function idDocumentMaxLength(type: IdDocumentType): number {
	return type === "CITIZEN_CARD" ? 14 : 12;
}

/** Upper case; residence-permit and passport numbers also lose spaces and hyphens. */
export function normalizeIdDocument(type: IdDocumentType, number: string): string {
	const upper = number.toUpperCase();
	return type === "CITIZEN_CARD" ? upper : upper.replace(/[\s-]/g, "");
}

/** The Cartão de Cidadão check: from the right, every second value doubled; the sum ends in 0. */
export function hasValidCcCheckDigit(number: string): boolean {
	const chars = number.replace(/ /g, "").toUpperCase();
	if (chars.length !== 12) return false;
	let sum = 0;
	let doubled = false;
	for (const c of [...chars].reverse()) {
		let value: number;
		if (c >= "0" && c <= "9") value = Number(c);
		else if (c >= "A" && c <= "Z") value = c.charCodeAt(0) - 55;
		else return false;
		if (doubled) {
			value *= 2;
			if (value > 9) value -= 9;
		}
		sum += value;
		doubled = !doubled;
	}
	return sum % 10 === 0;
}

/**
 * Whether [number] is right for its type. A CC typed or changed must pass the check digit too; one
 * already on file ([original]) is only held to the format, as the server does.
 */
export function validateIdDocument(
	type: IdDocumentType,
	number: string,
	original?: IdDocumentValue | null,
): boolean {
	const value = normalizeIdDocument(type, number.trim());
	switch (type) {
		case "CITIZEN_CARD": {
			if (!CITIZEN_CARD.test(value)) return false;
			const unchanged = original?.type === type && original.number === value;
			return unchanged || hasValidCcCheckDigit(value);
		}
		case "RESIDENCE_PERMIT":
			return RESIDENCE_PERMIT.test(value);
		case "PASSPORT":
			return PASSPORT.test(value);
	}
}

const KEY: Record<IdDocumentType, "citizenCard" | "residencePermit" | "passport"> = {
	CITIZEN_CARD: "citizenCard",
	RESIDENCE_PERMIT: "residencePermit",
	PASSPORT: "passport",
};

/** The document's name: "Cartão de Cidadão", "Título de Residência", "Passaporte". */
export function idDocumentLabel(type: IdDocumentType | null | undefined): string {
	return t(`components.idDocument.types.${KEY[type ?? "CITIZEN_CARD"]}`);
}

/** The document a person already has on file, or null without a number. */
export function idDocumentOnFile(
	person:
		| { readonly idDocumentType?: IdDocumentType | null; readonly cc?: string | null }
		| null
		| undefined,
): IdDocumentValue | null {
	return person?.cc ? { type: person.idDocumentType ?? "CITIZEN_CARD", number: person.cc } : null;
}

/** "Passaporte · P4821937", or null without a number: one line for summaries and lists. */
export function idDocumentSummary(
	type: IdDocumentType | null | undefined,
	number: string | null | undefined,
): string | null {
	return number ? `${idDocumentLabel(type)} · ${number}` : null;
}

/** The number field's label, hint and error for this type. */
export function idDocumentNumberText(type: IdDocumentType) {
	const key = KEY[type];
	return {
		label: t(`components.idDocument.numberLabels.${key}`),
		hint: t(`components.idDocument.hints.${key}`),
		invalid: t(`components.idDocument.invalid.${key}`),
	};
}
