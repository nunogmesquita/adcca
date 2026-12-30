import type { CreateAdminEnrollmentRequest, EnrollmentSubmissionAdmin } from "@/api/enrollments";
import {
	type AthleteValues,
	athleteRequest,
	athleteValues,
	type GuardianValues,
	guardianProblem,
	guardianRequest,
	guardianValues,
} from "@/features/admin/shared/personValues";
import type { IdDocumentValue } from "@/utils/idDocuments";
import { formProblem } from "@/utils/validation";

/** One activity chosen, its sport and level empty until picked. */
export interface SelectionEntry {
	/** Tells the rows apart while they are added and removed. */
	id: string;
	sport: string;
	level: string;
}

/** An enrolment as the admin's forms hold it. */
export interface EnrollmentValues {
	athlete: AthleteValues;
	guardian: GuardianValues;
	selections: SelectionEntry[];
	isCoachChild: boolean;
	observations: string;
}

export function emptySelection(): SelectionEntry {
	return { id: crypto.randomUUID(), sport: "", level: "" };
}

/** The saved enrolment as the form's values. */
export function enrollmentValues(saved: EnrollmentSubmissionAdmin): EnrollmentValues {
	return {
		athlete: athleteValues(saved.athlete),
		guardian: guardianValues({
			name: saved.parentName,
			email: saved.parentEmail,
			phone: saved.parentPhone,
			nif: saved.parentNif,
			cc: saved.parentCc,
			idDocumentType: saved.parentIdDocumentType,
			ccValidity: saved.parentCcValidity,
			relation: saved.parentRelation,
			whatsAppConsent: saved.whatsAppConsent,
		}),
		// The same ids every time, so that an untouched draft equals what was saved.
		selections: saved.selections.map(({ sport, level }, i) => ({ id: `saved-${i}`, sport, level })),
		isCoachChild: saved.isCoachChild,
		observations: saved.observations ?? "",
	};
}

/** The enrolment as the API takes it. */
export function enrollmentRequest(values: EnrollmentValues): CreateAdminEnrollmentRequest {
	return {
		athlete: athleteRequest(values.athlete),
		parent: { ...guardianRequest(values.guardian), phone: values.guardian.phone },
		selections: values.selections.map(({ sport, level }) => ({ sport, level })),
		isCoachChild: values.isCoachChild,
		observations: values.observations || undefined,
	};
}

/** What is missing or not valid in the guardian of an enrolment, whose phone must be known. */
export function enrolledGuardianProblem(
	guardian: GuardianValues,
	onFile?: IdDocumentValue | null,
): string | null {
	return formProblem([guardian.phone]) ?? guardianProblem(guardian, onFile);
}

/** Every activity needs its sport and its level. */
export function selectionsProblem(selections: readonly SelectionEntry[]): string | null {
	return formProblem(selections.flatMap(({ sport, level }) => [sport, level]));
}
