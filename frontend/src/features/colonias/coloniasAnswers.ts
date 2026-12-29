import type {
	PublicColoniasEnrollmentRequest,
	PublicEditionEnrollmentResponse,
} from "@/api/colonias";
import { type CampAnswers, campRequest, EMPTY_CAMP_ANSWERS } from "@/features/shared/campAnswers";
import { t } from "@/i18n";

/** What the Colónias sign-up asks. */
export interface ColoniasAnswers extends CampAnswers {
	schoolYear: string;
}

export const EMPTY_COLONIAS_ANSWERS: ColoniasAnswers = { ...EMPTY_CAMP_ANSWERS, schoolYear: "" };

export function toColoniasRequest(answers: ColoniasAnswers): PublicColoniasEnrollmentRequest {
	return { ...campRequest(answers), schoolYear: answers.schoolYear || undefined };
}

/** What the family is told once the form is sent: a place, or a place on the waiting list. */
export function successCopy(result: Pick<PublicEditionEnrollmentResponse, "waitlisted"> | null): {
	title: string;
	subtitle: string;
} {
	return result?.waitlisted
		? {
				title: t("colonias.stepSummary.waitlistedTitle"),
				subtitle: t("colonias.stepSummary.waitlistedMessage"),
			}
		: {
				title: t("shared.summary.successTitle"),
				subtitle: t("colonias.stepSummary.successMessage"),
			};
}
