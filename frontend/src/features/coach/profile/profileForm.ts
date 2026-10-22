import type { TptdGrade, UefaGrade } from "@/api/coaches";
import type { CoachProfile, CoachProfileUpdate } from "@/api/coachProfile";
import type { DocumentInfo } from "@/api/documents";
import { t } from "@/i18n";
import {
	isValidPtIban,
	normalizeIban,
	validateCc,
	validateNif,
	validatePhone,
} from "@/utils/validation";

/** The profile as the form edits it: every field is text, empty meaning "not given". */
export interface CoachProfileFormValue {
	fullName: string;
	birthDate: string;
	phone: string;
	nif: string;
	cc: string;
	ccValidity: string;
	iban: string;
	sports: string[];
	tptdNumber: string;
	tptdGrade: TptdGrade | "";
	uefaGrade: UefaGrade | "";
}

export type ProfileField = keyof CoachProfileFormValue;

export function toFormValue(profile: CoachProfile): CoachProfileFormValue {
	return {
		fullName: profile.fullName,
		birthDate: profile.birthDate ?? "",
		phone: profile.phone ?? "",
		nif: profile.nif ?? "",
		cc: profile.cc ?? "",
		ccValidity: profile.ccValidity ?? "",
		iban: profile.iban ?? "",
		sports: profile.sports,
		tptdNumber: profile.tptdNumber ?? "",
		tptdGrade: profile.tptdGrade ?? "",
		uefaGrade: profile.uefaGrade ?? "",
	};
}

export function toUpdateRequest(
	value: CoachProfileFormValue,
	complete?: boolean,
): CoachProfileUpdate {
	return {
		fullName: value.fullName.trim(),
		birthDate: value.birthDate || null,
		phone: value.phone || null,
		nif: value.nif || null,
		cc: value.cc.trim() || null,
		ccValidity: value.ccValidity || null,
		iban: value.iban.trim() ? normalizeIban(value.iban) : null,
		sports: value.sports,
		tptdNumber: value.tptdNumber.trim() || null,
		tptdGrade: value.tptdGrade || null,
		uefaGrade: value.uefaGrade || null,
		...(complete ? { complete: true } : {}),
	};
}

/** What is wrong with the value, by field, in words for the coach. Empty when it can be saved. */
export function profileErrors(value: CoachProfileFormValue): Partial<Record<ProfileField, string>> {
	const errors: Partial<Record<ProfileField, string>> = {};
	if (!value.fullName.trim()) errors.fullName = t("coach.profile.errors.fullName");
	if (value.phone && !validatePhone(value.phone)) errors.phone = t("coach.profile.errors.phone");
	if (value.nif && !validateNif(value.nif)) errors.nif = t("coach.profile.errors.nif");
	if (value.cc.trim() && !validateCc(value.cc.trim())) errors.cc = t("coach.profile.errors.cc");
	if (value.iban.trim() && !isValidPtIban(value.iban)) errors.iban = t("coach.profile.errors.iban");
	return errors;
}

/** The welcome steps also need a phone and a birth date, so the club can reach the coach. */
export function missingForWelcome(value: CoachProfileFormValue): ProfileField[] {
	const missing: ProfileField[] = [];
	if (!value.phone) missing.push("phone");
	if (!value.birthDate) missing.push("birthDate");
	return missing;
}

/** Whether a TPTD or UEFA document is on file, which taking Futsal off the coach deletes. */
export function hasLicenceDocuments(documents: readonly DocumentInfo[]): boolean {
	return documents.some((d) => d.docType === "TPTD_CERTIFICATE" || d.docType === "UEFA_LICENSE");
}
