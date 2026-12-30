// --- Regex patterns ---

const PT_NIF_REGEX = /^[1-9]\d{8}$/;
const PT_CC_REGEX = /^\d{8}\s?[A-Z0-9]\s?[A-Z0-9]{2}\s?[A-Z0-9]$/;
/** PT50 and 21 digits, with room for the spaces people type. */
export const IBAN_MAX_LENGTH = 34;

const PT_IBAN_REGEX = /^PT50\d{21}$/;
const PT_PHONE_REGEX = /^9\d{8}$/;
const EMAIL_REGEX = /^[a-zA-Z0-9._%+-]+@[a-zA-Z0-9.-]+\.[a-zA-Z]{2,}$/;
const PT_ZIP_CODE_REGEX = /^\d{4}-\d{3}$/;

// --- Validators ---

export function validateCc(cc: string): boolean {
	return PT_CC_REGEX.test(cc);
}

export function validateNif(nif: string): boolean {
	if (!PT_NIF_REGEX.test(nif)) return false;
	const digits = nif.split("").map(Number);
	const checksum = digits.slice(0, 8).reduce((sum, d, i) => sum + d * (9 - i), 0);
	const remainder = checksum % 11;
	const checkDigit = remainder < 2 ? 0 : 11 - remainder;
	return digits[8] === checkDigit;
}

/** Spaces removed and letters upper-cased, which is how an IBAN is stored. */
export function normalizeIban(iban: string): string {
	return iban.replace(/\s/g, "").toUpperCase();
}

/** A Portuguese IBAN: PT50 and 21 digits, with the mod-97 check of ISO 13616. */
export function isValidPtIban(iban: string): boolean {
	const normalized = normalizeIban(iban);
	if (!PT_IBAN_REGEX.test(normalized)) return false;
	const rearranged = normalized.slice(4) + normalized.slice(0, 4);
	const digits = rearranged.replace(/[A-Z]/g, (c) => String(c.charCodeAt(0) - 55));
	let remainder = 0;
	for (const digit of digits) remainder = (remainder * 10 + Number(digit)) % 97;
	return remainder === 1;
}

export function validatePhone(phone: string): boolean {
	return PT_PHONE_REGEX.test(phone);
}

/**
 * A phone as typed or autofilled ("+351 912 345 678", "00351912345678", "912 345 678") reduced to
 * the nine national digits the club stores. Also right after each key while it is being typed: no
 * national number starts with 351, so the prefix goes as soon as the 9 after it is there.
 */
export function normalizePhone(input: string): string {
	const digits = input.replace(/\D/g, "");
	const national = digits.replace(/^(00351|351)(?=9)/, "");
	return national.slice(0, 9);
}

export function validateEmail(email: string): boolean {
	return EMAIL_REGEX.test(email);
}

/** Shapes what is typed as a Portuguese postal code: digits only, with the dash after the fourth. */
export function formatZipCode(raw: string): string {
	const digits = raw.replaceAll(/\D/g, "").slice(0, 7);
	return digits.length > 4 ? `${digits.slice(0, 4)}-${digits.slice(4)}` : digits;
}

/** What an empty postal code field shows, so the user sees the shape to fill. */
export const ZIP_CODE_PLACEHOLDER = "____-___";

export function validateZipCode(zipCode: string): boolean {
	return PT_ZIP_CODE_REGEX.test(zipCode);
}

export function timesOverlap(startA: string, endA: string, startB: string, endB: string): boolean {
	const toMin = (t: string) => {
		const parts = t.split(":").map(Number);
		return (parts[0] ?? 0) * 60 + (parts[1] ?? 0);
	};
	return toMin(startA) < toMin(endB) && toMin(startB) < toMin(endA);
}

/** Returns yesterday's date as an ISO string (YYYY-MM-DD) for use as max on birthDate inputs. */
export function yesterdayIso(): string {
	const d = new Date();
	d.setDate(d.getDate() - 1);
	return toIsoDate(d);
}

/** Whether an ISO date (YYYY-MM-DD) is no later than yesterday, as a birth date has to be. */
export function isPastDate(iso: string): boolean {
	return iso <= yesterdayIso();
}

// --- Validation error messages (consistent across all forms) ---

import { t } from "@/i18n";
import { toIsoDate } from "@/utils/dateUtils";

export const validationMessages = {
	get invalidNif() {
		return t("enrollment.validation.invalidNif");
	},
	get invalidCc() {
		return t("enrollment.validation.invalidCc");
	},
	get invalidPhone() {
		return t("enrollment.validation.invalidPhone");
	},
	get invalidEmail() {
		return t("enrollment.validation.invalidEmail");
	},
	get invalidZipCode() {
		return t("enrollment.validation.invalidZipCode");
	},
	get formHasErrors() {
		return t("admin.coaches.validationErrors");
	},
} as const;

/**
 * What a form says when a required text is empty or a filled one is not valid, else null. Each check
 * is a value and its rule, e.g. `[form.nif, validateNif]`; an empty value passes it.
 */
export function formProblem(
	required: readonly string[],
	checks: readonly [value: string | null | undefined, isValid: (value: string) => boolean][] = [],
): string | null {
	const complete = required.every((value) => value.trim() !== "");
	const valid = checks.every(([value, isValid]) => !value || isValid(value));
	return complete && valid ? null : validationMessages.formHasErrors;
}
