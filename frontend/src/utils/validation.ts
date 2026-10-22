// --- Regex patterns ---

const PT_NIF_REGEX = /^[1-9]\d{8}$/;
const PT_CC_REGEX = /^\d{8}\s?[A-Z0-9]\s?[A-Z0-9]{2}\s?[A-Z0-9]$/;
const PT_PHONE_REGEX = /^9\d{8}$/;
const EMAIL_REGEX = /^[a-zA-Z0-9._%+-]+@[a-zA-Z0-9.-]+\.[a-zA-Z]{2,}$/;
const PT_ZIP_CODE_REGEX = /^\d{4}-\d{3}$/;
const NISS_REGEX = /^\d{11}$/;
const HEALTH_NUMBER_REGEX = /^\d{9}$/;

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

export function validatePhone(phone: string): boolean {
	return PT_PHONE_REGEX.test(phone);
}

export function validateEmail(email: string): boolean {
	return EMAIL_REGEX.test(email);
}

export function validateZipCode(zipCode: string): boolean {
	return PT_ZIP_CODE_REGEX.test(zipCode);
}

export function validateNiss(niss: string): boolean {
	return NISS_REGEX.test(niss);
}

export function validateHealthNumber(healthNumber: string): boolean {
	return HEALTH_NUMBER_REGEX.test(healthNumber);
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
	get invalidNiss() {
		return t("enrollment.validation.invalidNiss");
	},
	get invalidHealthNumber() {
		return t("enrollment.validation.invalidUtente");
	},
	get formHasErrors() {
		return t("admin.coaches.validationErrors");
	},
} as const;
