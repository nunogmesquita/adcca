import type { AthleteData, AthleteParent } from "@/api/athletes";
import type { AthleteAdmin } from "@/api/enrollments";
import type { SaveParentRequest } from "@/api/parents";
import {
	type IdDocumentDraft,
	type IdDocumentValue,
	idDocumentCheck,
	idDocumentDraft,
	idDocumentRequest,
	NO_ID_DOCUMENT,
} from "@/utils/idDocuments";
import {
	formProblem,
	validateEmail,
	validateNif,
	validatePhone,
	validateZipCode,
} from "@/utils/validation";

/** What the admin's forms ask about an athlete. */
export interface AthleteValues extends IdDocumentDraft {
	name: string;
	birthDate: string;
	gender: string;
	schoolYear: string;
	phone: string;
	nif: string;
	address: string;
	zipCode: string;
	city: string;
	height: string;
	weight: string;
	isCaldinhasStudent: boolean;
	/** Absent when the form doesn't ask, which leaves the saved answer as it is. */
	isEducatorChild?: boolean;
	/** Absent when the form doesn't ask; null while nobody has answered. */
	imageConsent?: boolean | null;
}

/** What the admin's forms ask about a guardian. */
export interface GuardianValues extends IdDocumentDraft {
	name: string;
	email: string;
	phone: string;
	relation: string;
	nif: string;
	whatsAppConsent: boolean;
}

export const EMPTY_ATHLETE: AthleteValues = {
	name: "",
	birthDate: "",
	gender: "",
	schoolYear: "",
	phone: "",
	nif: "",
	...NO_ID_DOCUMENT,
	address: "",
	zipCode: "",
	city: "",
	height: "",
	weight: "",
	isCaldinhasStudent: false,
	isEducatorChild: false,
};

export const EMPTY_GUARDIAN: GuardianValues = {
	name: "",
	email: "",
	phone: "",
	relation: "",
	nif: "",
	...NO_ID_DOCUMENT,
	whatsAppConsent: false,
};

/** The saved athlete as the form's values. */
export function athleteValues(
	saved: Omit<AthleteAdmin, "id"> & Pick<AthleteValues, "isEducatorChild">,
): AthleteValues {
	return {
		name: saved.name,
		birthDate: saved.birthDate,
		gender: saved.gender,
		schoolYear: saved.schoolYear ?? "",
		phone: saved.phone ?? "",
		nif: saved.nif ?? "",
		...idDocumentDraft(saved),
		address: saved.address ?? "",
		zipCode: saved.zipCode ?? "",
		city: saved.city ?? "",
		height: saved.height?.toString() ?? "",
		weight: saved.weight?.toString() ?? "",
		isCaldinhasStudent: saved.isCaldinhasStudent,
		isEducatorChild: saved.isEducatorChild,
	};
}

/** The saved guardian as the form's values. */
export function guardianValues(saved: Omit<AthleteParent, "id">): GuardianValues {
	return {
		name: saved.name,
		email: saved.email,
		phone: saved.phone ?? "",
		relation: saved.relation,
		nif: saved.nif ?? "",
		...idDocumentDraft(saved),
		whatsAppConsent: saved.whatsAppConsent,
	};
}

const wholeNumber = (text: string) => (text ? Math.trunc(Number(text)) : undefined);

/** The athlete as the API takes it. The image consent goes apart: each form treats it its own way. */
export function athleteRequest(values: AthleteValues): AthleteData {
	return {
		name: values.name,
		birthDate: values.birthDate,
		gender: values.gender,
		schoolYear: values.schoolYear || undefined,
		phone: values.phone || undefined,
		nif: values.nif || undefined,
		...idDocumentRequest(values),
		address: values.address || undefined,
		zipCode: values.zipCode || undefined,
		city: values.city || undefined,
		height: wholeNumber(values.height),
		weight: wholeNumber(values.weight),
		isCaldinhasStudent: values.isCaldinhasStudent,
		isEducatorChild: values.isEducatorChild,
	};
}

/** The guardian as the API takes it. */
export function guardianRequest(values: GuardianValues): SaveParentRequest {
	return {
		name: values.name,
		email: values.email,
		phone: values.phone || undefined,
		relation: values.relation,
		nif: values.nif || undefined,
		...idDocumentRequest(values),
		whatsAppConsent: values.whatsAppConsent,
	};
}

/**
 * What is missing or not valid in the athlete's data, else null. An unchanged document number, the one
 * [onFile], is not held to its check digit.
 */
export function athleteProblem(
	values: AthleteValues,
	onFile?: IdDocumentValue | null,
): string | null {
	return formProblem(
		[values.name, values.birthDate, values.gender],
		[
			[values.phone, validatePhone],
			[values.zipCode, validateZipCode],
			[values.nif, validateNif],
			idDocumentCheck(values, onFile),
		],
	);
}

/** What is missing or not valid in the guardian's data, else null. */
export function guardianProblem(
	values: GuardianValues,
	onFile?: IdDocumentValue | null,
): string | null {
	return formProblem(
		[values.name, values.email, values.relation],
		[
			[values.email, validateEmail],
			[values.phone, validatePhone],
			[values.nif, validateNif],
			idDocumentCheck(values, onFile),
		],
	);
}
