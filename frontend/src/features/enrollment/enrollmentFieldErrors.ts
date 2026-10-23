import type { FieldErrorItem } from "@/components/form";
import { t } from "@/i18n";
import type { NavigableStep } from "./enrollment.navigation";

/** The label and owning step of each field the server validates, so "Corrigir" can take the parent there. */
const FIELDS: Record<string, { label: () => string; step: NavigableStep }> = {
	"athlete.birthDate": {
		label: () => t("enrollment.stepSummary.fields.athleteBirthDate"),
		step: "activities",
	},
	"athlete.schoolYear": {
		label: () => t("enrollment.stepSummary.fields.athleteSchoolYear"),
		step: "activities",
	},
	selections: { label: () => t("enrollment.stepSummary.fields.selections"), step: "activities" },
	"athlete.name": { label: () => t("enrollment.stepSummary.fields.athleteName"), step: "athlete" },
	"athlete.gender": {
		label: () => t("enrollment.stepSummary.fields.athleteGender"),
		step: "athlete",
	},
	"athlete.nif": { label: () => t("enrollment.stepSummary.fields.athleteNif"), step: "athlete" },
	"athlete.cc": { label: () => t("enrollment.stepSummary.fields.athleteCc"), step: "athlete" },
	"athlete.ccValidity": {
		label: () => t("enrollment.stepSummary.fields.athleteCcValidity"),
		step: "athlete",
	},
	"athlete.address": {
		label: () => t("enrollment.stepSummary.fields.athleteAddress"),
		step: "athlete",
	},
	"athlete.zipCode": {
		label: () => t("enrollment.stepSummary.fields.athleteZipCode"),
		step: "athlete",
	},
	"athlete.city": { label: () => t("enrollment.stepSummary.fields.athleteCity"), step: "athlete" },
	"athlete.phone": {
		label: () => t("enrollment.stepSummary.fields.athletePhone"),
		step: "athlete",
	},
	"athlete.height": {
		label: () => t("enrollment.stepSummary.fields.athleteHeight"),
		step: "athlete",
	},
	"athlete.weight": {
		label: () => t("enrollment.stepSummary.fields.athleteWeight"),
		step: "athlete",
	},
	"parent.name": { label: () => t("enrollment.stepSummary.fields.parentName"), step: "parent" },
	"parent.email": { label: () => t("enrollment.stepSummary.fields.parentEmail"), step: "parent" },
	"parent.phone": { label: () => t("enrollment.stepSummary.fields.parentPhone"), step: "parent" },
	"parent.nif": { label: () => t("enrollment.stepSummary.fields.parentNif"), step: "parent" },
	"parent.cc": { label: () => t("enrollment.stepSummary.fields.parentCc"), step: "parent" },
	"parent.ccValidity": {
		label: () => t("enrollment.stepSummary.fields.parentCcValidity"),
		step: "parent",
	},
	"parent.relation": {
		label: () => t("enrollment.stepSummary.fields.parentRelation"),
		step: "parent",
	},
};

/** Turns the server's field errors into list items with friendly labels and links to their step. */
export function toFieldErrorItems(
	fieldErrors: Record<string, string>,
	goToStep: (step: NavigableStep) => void,
): FieldErrorItem[] {
	return Object.entries(fieldErrors).map(([field, message]) => {
		// Selection errors arrive indexed (selections[0].level); they all belong to the activities step.
		const path = field.startsWith("selections") ? "selections" : field;
		const known = FIELDS[path];
		return {
			key: field,
			label: known ? known.label() : field,
			message,
			onFix: known ? () => goToStep(known.step) : undefined,
		};
	});
}
