import type { AthleteData, AthleteParent } from "@/api/athletes";
import type { AthleteAdmin } from "@/api/enrollments";
import type { SaveParentRequest } from "@/api/parents";
import { type IdDocumentType, type IdDocumentValue, validateIdDocument } from "@/utils/idDocuments";
import {
	formProblem,
	validateEmail,
	validateNif,
	validatePhone,
	validateZipCode,
} from "@/utils/validation";

/** A person's tax number and identity document, as a form holds them: a blank is an empty text. */
export interface IdentityValues {
	nif: string;
	idDocumentType: IdDocumentType;
	cc: string;
	ccValidity: string;
}

/** What the admin's forms ask about an athlete. */
export interface AthleteValues extends IdentityValues {
	name: string;
	birthDate: string;
	gender: string;
	schoolYear: string;
	phone: string;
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
export interface GuardianValues extends IdentityValues {
	name: string;
	email: string;
	phone: string;
	relation: string;
	whatsAppConsent: boolean;
}

const NO_IDENTITY: IdentityValues = {
	nif: "",
	idDocumentType: "CITIZEN_CARD",
	cc: "",
	ccValidity: "",
};

export const EMPTY_ATHLETE: AthleteValues = {
	name: "",
	birthDate: "",
	gender: "",
	schoolYear: "",
	phone: "",
	...NO_IDENTITY,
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
	...NO_IDENTITY,
	whatsAppConsent: false,
};

type SavedIdentity = Pick<AthleteParent, "nif" | "idDocumentType" | "cc" | "ccValidity">;

function identityValues(saved: SavedIdentity): IdentityValues {
	return {
		nif: saved.nif ?? "",
		idDocumentType: saved.idDocumentType ?? "CITIZEN_CARD",
		cc: saved.cc ?? "",
		ccValidity: saved.ccValidity ?? "",
	};
}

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
		...identityValues(saved),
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
		...identityValues(saved),
		whatsAppConsent: saved.whatsAppConsent,
	};
}

function identityRequest(values: IdentityValues) {
	return {
		nif: values.nif || undefined,
		idDocumentType: values.idDocumentType,
		cc: values.cc || undefined,
		ccValidity: values.ccValidity || undefined,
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
		...identityRequest(values),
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
		...identityRequest(values),
		whatsAppConsent: values.whatsAppConsent,
	};
}

type Check = [value: string, isValid: (value: string) => boolean];

/** The checks of the identity. An unchanged number [onFile] is not held to the check digit. */
function identityChecks(values: IdentityValues, onFile?: IdDocumentValue | null): Check[] {
	return [
		[values.nif, validateNif],
		[values.cc, (number) => validateIdDocument(values.idDocumentType, number, onFile)],
	];
}

/** What is missing or not valid in the athlete's data, else null. */
export function athleteProblem(
	values: AthleteValues,
	onFile?: IdDocumentValue | null,
): string | null {
	return formProblem(
		[values.name, values.birthDate, values.gender],
		[
			[values.phone, validatePhone],
			[values.zipCode, validateZipCode],
			...identityChecks(values, onFile),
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
			...identityChecks(values, onFile),
		],
	);
}
