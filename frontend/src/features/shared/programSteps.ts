import type { StepperStep } from "@/components/form";
import { t } from "@/i18n";

export type ProgramStep =
	| "editionCards"
	| "childType"
	| "athleteSearch"
	| "childInfo"
	| "parent"
	| "edition"
	| "summary";

interface ProgramStepsOptions {
	/** null until the parent says whether the child is already an ADCCA athlete. */
	readonly existingAthlete: boolean | null;
	/** Label for the step where the edition/days are chosen, e.g. "Dias". */
	readonly editionLabel: string;
	/** Férias starts by choosing which edition (Natal, Páscoa...). */
	readonly withEditionCards?: boolean;
}

/**
 * The steps a Férias/Colónias enrolment goes through. Existing athletes verify by email and skip
 * the child and parent details; until the choice is made the longer, new-child path is shown.
 */
export function programSteps({
	existingAthlete,
	editionLabel,
	withEditionCards = false,
}: ProgramStepsOptions): StepperStep<ProgramStep>[] {
	const steps: StepperStep<ProgramStep>[] = [];
	if (withEditionCards)
		steps.push({ key: "editionCards", label: t("components.programSteps.editionCards") });
	steps.push({ key: "childType", label: t("components.programSteps.childType") });
	if (existingAthlete) {
		steps.push({ key: "athleteSearch", label: t("components.programSteps.athleteSearch") });
	} else {
		steps.push({ key: "childInfo", label: t("components.programSteps.childInfo") });
		steps.push({ key: "parent", label: t("components.programSteps.parent") });
	}
	steps.push({ key: "edition", label: editionLabel });
	steps.push({ key: "summary", label: t("components.programSteps.summary") });
	return steps;
}

/** Whether a step belongs in the stepper (the success screen does not). */
export function isProgramStep(step: string): step is ProgramStep {
	return step !== "success";
}
