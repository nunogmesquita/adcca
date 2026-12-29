import type { CreateAdminEnrollmentRequest } from "@/api/enrollments";
import type { IdDocumentType } from "@/utils/idDocuments";
import type { SelectionEntry } from "./useSelections";

export interface EnrollmentFormFields {
	athleteName: string;
	birthDate: string;
	gender: string;
	schoolYear: string;
	athleteNif: string;
	athleteCc: string;
	athleteIdDocumentType: IdDocumentType;
	athleteCcValidity: string;
	address: string;
	zipCode: string;
	city: string;
	athletePhone: string;
	height: string;
	weight: string;
	isCaldinhasStudent: boolean;
	/** Null leaves an existing athlete's answer as it is. */
	isEducatorChild?: boolean | null;
	parentName: string;
	parentEmail: string;
	parentPhone: string;
	parentNif: string;
	parentCc: string;
	parentIdDocumentType: IdDocumentType;
	parentCcValidity: string;
	relation: string;
	whatsAppConsent: boolean;
	selections: SelectionEntry[];
	isCoachChild: boolean;
	/** The coach this athlete is a son or daughter of, if any. */
	coachId?: string;
	observations: string;
	/** The admin ticked that the guardian authorised image use; unticked leaves it unasked. */
	imageConsent?: boolean;
	/** The existing athlete to add the activities to; none creates a new athlete. */
	athleteId?: string;
}

export function buildEnrollmentRequest(fields: EnrollmentFormFields): CreateAdminEnrollmentRequest {
	return {
		athlete: {
			name: fields.athleteName,
			birthDate: fields.birthDate,
			gender: fields.gender,
			schoolYear: fields.schoolYear || undefined,
			nif: fields.athleteNif || undefined,
			cc: fields.athleteCc || undefined,
			idDocumentType: fields.athleteIdDocumentType,
			ccValidity: fields.athleteCcValidity || undefined,
			address: fields.address || undefined,
			zipCode: fields.zipCode || undefined,
			city: fields.city || undefined,
			phone: fields.athletePhone || undefined,
			height: fields.height ? Number.parseInt(fields.height, 10) : undefined,
			weight: fields.weight ? Number.parseInt(fields.weight, 10) : undefined,
			isCaldinhasStudent: fields.isCaldinhasStudent,
			isEducatorChild: fields.isEducatorChild ?? undefined,
		},
		parent: {
			name: fields.parentName,
			email: fields.parentEmail,
			phone: fields.parentPhone,
			nif: fields.parentNif || undefined,
			cc: fields.parentCc || undefined,
			idDocumentType: fields.parentIdDocumentType,
			ccValidity: fields.parentCcValidity || undefined,
			relation: fields.relation,
			whatsAppConsent: fields.whatsAppConsent,
		},
		selections: fields.selections.filter((s) => s.sport && s.level),
		isCoachChild: fields.isCoachChild,
		observations: fields.observations || undefined,
		athleteId: fields.athleteId,
		coachId: fields.coachId,
		imageConsent: fields.imageConsent || undefined,
	};
}
