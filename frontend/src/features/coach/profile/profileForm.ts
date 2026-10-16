import type { UefaGrade } from "@/api/coaches";
import type { CoachProfile, CoachProfileUpdate } from "@/api/coachProfile";
import { t } from "@/i18n";
import { validateCc, validateNif, validatePhone } from "@/utils/validation";

/** The profile as the form edits it: every field is text, empty meaning "not given". */
export interface CoachProfileFormValue {
	givenName: string;
	familyName: string;
	birthDate: string;
	phone: string;
	nif: string;
	cc: string;
	ccValidity: string;
	sports: string[];
	tptdNumber: string;
	tptdValidUntil: string;
	uefaGrade: UefaGrade | "";
	uefaValidUntil: string;
}

export type ProfileField = keyof CoachProfileFormValue;

export function toFormValue(profile: CoachProfile): CoachProfileFormValue {
	return {
		givenName: profile.givenName ?? "",
		familyName: profile.familyName ?? "",
		birthDate: profile.birthDate ?? "",
		phone: profile.phone ?? "",
		nif: profile.nif ?? "",
		cc: profile.cc ?? "",
		ccValidity: profile.ccValidity ?? "",
		sports: profile.sports,
		tptdNumber: profile.tptdNumber ?? "",
		tptdValidUntil: profile.tptdValidUntil ?? "",
		uefaGrade: profile.uefaGrade ?? "",
		uefaValidUntil: profile.uefaValidUntil ?? "",
	};
}

export function toUpdateRequest(
	value: CoachProfileFormValue,
	complete?: boolean,
): CoachProfileUpdate {
	return {
		givenName: value.givenName.trim(),
		familyName: value.familyName.trim(),
		birthDate: value.birthDate || null,
		phone: value.phone || null,
		nif: value.nif || null,
		cc: value.cc.trim() || null,
		ccValidity: value.ccValidity || null,
		sports: value.sports,
		tptdNumber: value.tptdNumber.trim() || null,
		tptdValidUntil: value.tptdValidUntil || null,
		uefaGrade: value.uefaGrade || null,
		uefaValidUntil: value.uefaValidUntil || null,
		...(complete ? { complete: true } : {}),
	};
}

/** What is wrong with the value, by field, in words for the coach. Empty when it can be saved. */
export function profileErrors(value: CoachProfileFormValue): Partial<Record<ProfileField, string>> {
	const errors: Partial<Record<ProfileField, string>> = {};
	if (!value.givenName.trim()) errors.givenName = t("coach.profile.errors.givenName");
	if (!value.familyName.trim()) errors.familyName = t("coach.profile.errors.familyName");
	if (value.phone && !validatePhone(value.phone)) errors.phone = t("coach.profile.errors.phone");
	if (value.nif && !validateNif(value.nif)) errors.nif = t("coach.profile.errors.nif");
	if (value.cc.trim() && !validateCc(value.cc.trim())) errors.cc = t("coach.profile.errors.cc");
	return errors;
}

/** The welcome steps also need a phone and a birth date, so the club can reach the coach. */
export function missingForWelcome(value: CoachProfileFormValue): ProfileField[] {
	const missing: ProfileField[] = [];
	if (!value.phone) missing.push("phone");
	if (!value.birthDate) missing.push("birthDate");
	return missing;
}
