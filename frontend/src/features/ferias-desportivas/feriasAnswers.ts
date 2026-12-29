import type { PublicEditionEnrollmentResponse } from "@/api/colonias";
import type { PublicFeriasDesportivasEnrollmentRequest } from "@/api/feriasDesportivas";
import { type CampAnswers, campRequest, EMPTY_CAMP_ANSWERS } from "@/features/shared/campAnswers";
import { t } from "@/i18n";
import { formatDate } from "@/utils/dateUtils";
import type { FeriasSiblingDraft, FirstChild } from "./siblingDrafts";

/** What the Férias Desportivas sign-up asks. */
export interface FeriasAnswers extends CampAnswers {
	/** A new child's NIF; an athlete's is on their record. */
	childNif: string;
	/** A new child is said to be an educator's; null until answered. */
	educatorChild: boolean | null;
	/** The athlete picked is an educator's, from their record: the server prices with it. */
	athleteEducatorChild: boolean;
	selectedDays: string[];
	/** The family has another child booked in the edition. */
	siblingDiscount: boolean;
	/** Brothers and sisters signed up on the same form. */
	siblings: FeriasSiblingDraft[];
	healthFit: boolean;
	healthNoContraindication: boolean;
}

export const EMPTY_FERIAS_ANSWERS: FeriasAnswers = {
	...EMPTY_CAMP_ANSWERS,
	childNif: "",
	educatorChild: null,
	athleteEducatorChild: false,
	selectedDays: [],
	siblingDiscount: false,
	siblings: [],
	healthFit: false,
	healthNoContraindication: false,
};

export function toFeriasRequest(answers: FeriasAnswers): PublicFeriasDesportivasEnrollmentRequest {
	return {
		...campRequest(answers),
		// An athlete's NIF and educator answer come from their record.
		...(answers.athleteId
			? {}
			: { childNif: answers.childNif, educatorChild: answers.educatorChild }),
		selectedDays: answers.selectedDays,
		healthDeclaration: answers.healthFit && answers.healthNoContraindication,
		siblingDiscount: answers.siblingDiscount,
		siblings: answers.siblings.map((s) => ({
			childName: s.childName.trim(),
			childBirthDate: s.childBirthDate,
			childNif: s.childNif,
			educatorChild: s.educatorChild,
			selectedDays: s.selectedDays,
		})),
	};
}

/** The first child of the form; an athlete's NIF isn't shown, as it is on their record. */
export function firstChild({
	athleteId,
	childName,
	childBirthDate,
	childNif,
}: FeriasAnswers): FirstChild {
	return { childName, childBirthDate, childNif: athleteId ? "" : childNif };
}

/** Whether the first child gets the educator discount, when the edition has one. */
export function isEducatorChild(answers: FeriasAnswers): boolean {
	return answers.athleteId ? answers.athleteEducatorChild : answers.educatorChild === true;
}

/** What the family needs to know after sending the form: confirmed or waiting, and how they pay. */
export function successMessage(
	result: PublicEditionEnrollmentResponse | null,
	firstDay: string | undefined,
): string {
	if (!result) return t("ferias.stepSummary.successMessage");
	if (result.waitlisted) return t("ferias.stepSummary.successWaitlisted");
	const parts = [
		result.merged ? t("ferias.stepSummary.successMerged") : null,
		result.amount > 0
			? t("ferias.stepSummary.successPayment", { date: firstDay ? formatDate(firstDay) : "" })
			: t("ferias.stepSummary.successNothingToPay"),
		(result.waitlistedDays?.length ?? 0) > 0
			? t("ferias.stepSummary.successSomeWaitlisted", {
					count: String(result.waitlistedDays?.length),
				})
			: null,
	];
	return parts.filter(Boolean).join(" ");
}
