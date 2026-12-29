import type { ActivitySelection, AthleteRenewalData, CreateEnrollmentRequest } from "@/api/client";
import type { IdDocumentType } from "@/utils/idDocuments";

/** The child as the form holds them: numbers as typed, the yes/no questions null until answered. */
export interface AthleteAnswers {
	name: string;
	birthDate: string;
	gender: string;
	schoolYear: string;
	phone: string;
	nif: string;
	cc: string;
	ccValidity: string;
	idDocumentType: IdDocumentType;
	address: string;
	zipCode: string;
	city: string;
	height: string;
	weight: string;
	isCaldinhasStudent: boolean | null;
	/** Son or daughter of an educator of the Colégio: answered explicitly, no default. */
	isEducatorChild: boolean | null;
}

export interface ParentAnswers {
	name: string;
	email: string;
	phone: string;
	nif: string;
	cc: string;
	ccValidity: string;
	idDocumentType: IdDocumentType;
	relation: string;
	whatsApp: boolean | null;
}

/** Everything a sign-up or a renewal asks. */
export interface EnrollmentAnswers {
	athlete: AthleteAnswers;
	parent: ParentAnswers;
	selections: ActivitySelection[];
	hasSibling: boolean | null;
	isCoachChild: boolean | null;
	consentCancel: boolean;
	consentData: boolean;
	consentImage: boolean;
	observations: string;
}

export const EMPTY_ANSWERS: EnrollmentAnswers = {
	athlete: {
		name: "",
		birthDate: "",
		gender: "",
		schoolYear: "",
		phone: "",
		nif: "",
		cc: "",
		ccValidity: "",
		idDocumentType: "CITIZEN_CARD",
		address: "",
		zipCode: "",
		city: "",
		height: "",
		weight: "",
		isCaldinhasStudent: null,
		isEducatorChild: null,
	},
	parent: {
		name: "",
		email: "",
		phone: "",
		nif: "",
		cc: "",
		ccValidity: "",
		idDocumentType: "CITIZEN_CARD",
		relation: "",
		whatsApp: null,
	},
	selections: [],
	hasSibling: null,
	isCoachChild: null,
	consentCancel: false,
	consentData: false,
	consentImage: false,
	observations: "",
};

/** A renewal starts from what the club has on file; the activities and declarations are new. */
export function renewalAnswers(record: AthleteRenewalData): EnrollmentAnswers {
	const { parent } = record;
	return {
		...EMPTY_ANSWERS,
		athlete: {
			name: record.name,
			birthDate: record.birthDate,
			gender: record.gender,
			schoolYear: record.suggestedSchoolYear ?? record.schoolYear ?? "",
			phone: record.phone ?? "",
			nif: record.nif ?? "",
			cc: record.cc ?? "",
			ccValidity: record.ccValidity ?? "",
			idDocumentType: record.idDocumentType,
			address: record.address ?? "",
			zipCode: record.zipCode ?? "",
			city: record.city ?? "",
			height: record.height?.toString() ?? "",
			weight: record.weight?.toString() ?? "",
			isCaldinhasStudent: record.caldinhasStudent,
			isEducatorChild: record.educatorChild,
		},
		parent: {
			name: parent.name,
			email: parent.email,
			phone: parent.phone ?? "",
			nif: parent.nif ?? "",
			cc: parent.cc ?? "",
			ccValidity: parent.ccValidity ?? "",
			idDocumentType: parent.idDocumentType,
			relation: parent.relation,
			whatsApp: parent.whatsAppConsent,
		},
	};
}

const wholeNumber = (typed: string) => (typed ? Number.parseInt(typed, 10) : undefined);

/** What the server is sent: names trimmed, blanks left out, an unanswered question as a no. */
export function toEnrollmentRequest(answers: EnrollmentAnswers): CreateEnrollmentRequest {
	const { athlete, parent } = answers;
	return {
		athlete: {
			name: athlete.name.trim(),
			birthDate: athlete.birthDate,
			gender: athlete.gender,
			schoolYear: athlete.schoolYear,
			nif: athlete.nif || undefined,
			cc: athlete.cc || undefined,
			idDocumentType: athlete.idDocumentType,
			ccValidity: athlete.ccValidity || undefined,
			address: athlete.address || undefined,
			zipCode: athlete.zipCode || undefined,
			city: athlete.city || undefined,
			phone: athlete.phone || undefined,
			height: wholeNumber(athlete.height),
			weight: wholeNumber(athlete.weight),
			isCaldinhasStudent: athlete.isCaldinhasStudent === true,
			isEducatorChild: athlete.isEducatorChild === true,
		},
		parent: {
			name: parent.name.trim(),
			email: parent.email.trim().toLowerCase(),
			phone: parent.phone,
			nif: parent.nif || undefined,
			cc: parent.cc || undefined,
			idDocumentType: parent.idDocumentType,
			ccValidity: parent.ccValidity || undefined,
			relation: parent.relation,
			whatsAppConsent: parent.whatsApp === true,
		},
		selections: answers.selections,
		hasSibling: answers.hasSibling === true,
		isCoachChild: answers.isCoachChild === true,
		consentCancel: answers.consentCancel,
		consentData: answers.consentData,
		consentImage: answers.consentImage || undefined,
		observations: answers.observations.trim() || undefined,
	};
}
