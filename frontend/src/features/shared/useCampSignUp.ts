import { useState } from "react";
import type { AthleteSearchResult } from "@/api/client";
import type { PublicEditionEnrollmentResponse } from "@/api/colonias";
import { getParentVerificationToken } from "@/api/parentVerification";
import { useStepHistory } from "@/hooks/useStepHistory";
import { useVerifiedSubmit } from "@/hooks/useVerifiedSubmit";
import { t } from "@/i18n";
import { errorMessage } from "@/utils/errorMessage";
import type { CampAnswers, CampParent } from "./campAnswers";
import { type ProgramStep, programSteps } from "./programSteps";

interface CampSignUpOptions<A extends CampAnswers> {
	/** The blank form. */
	readonly initial: A;
	/** Label for the step where the edition or its days are chosen, e.g. "Dias". */
	readonly editionLabel: string;
	/** Férias starts by choosing which edition (Natal, Páscoa...). */
	readonly withEditionCards?: boolean;
	readonly send: (
		answers: A,
		verificationToken: string | undefined,
	) => Promise<PublicEditionEnrollmentResponse>;
}

/**
 * The sign-up for one of the camps while it is filled in: the answers, the step on screen and how
 * sending it went. An athlete's parent verifies by email before picking them; another child's
 * parent verifies the email they typed, right before sending.
 */
export function useCampSignUp<A extends CampAnswers>({
	initial,
	editionLabel,
	withEditionCards = false,
	send,
}: CampSignUpOptions<A>) {
	const [answers, setAnswers] = useState(initial);
	const firstStep = withEditionCards ? "editionCards" : "childType";
	const [step, setStep] = useState<ProgramStep | "success">(firstStep);
	const [submitting, setSubmitting] = useState(false);
	const [error, setError] = useState<string | null>(null);
	const [result, setResult] = useState<PublicEditionEnrollmentResponse | null>(null);

	const goBack = useStepHistory({ step, setStep, initialStep: firstStep, exitSteps: ["success"] });
	const steps = programSteps({
		existingAthlete: answers.isAdccaAthlete,
		editionLabel,
		withEditionCards,
	});
	const position = steps.findIndex((s) => s.key === step);

	/** An athlete is looked up next; another child's details are typed in. */
	function chooseChildType(isAdccaAthlete: boolean) {
		setAnswers((a) => ({ ...a, isAdccaAthlete, athleteId: isAdccaAthlete ? a.athleteId : null }));
		setStep(isAdccaAthlete ? "athleteSearch" : "childInfo");
	}

	function chooseAthlete({ id, name, birthDate }: AthleteSearchResult) {
		setAnswers((a) => ({ ...a, athleteId: id, childName: name, childBirthDate: birthDate }));
		setStep("edition");
	}

	async function submit() {
		setSubmitting(true);
		setError(null);
		try {
			setResult(await send(answers, getParentVerificationToken()));
			setStep("success");
		} catch (err) {
			setError(errorMessage(err, t("enrollment.submitError")));
		} finally {
			setSubmitting(false);
		}
	}
	const verified = useVerifiedSubmit(answers.athleteId ? null : answers.parent.email, submit);

	return {
		answers,
		change: (patch: Partial<A>) => setAnswers((a) => ({ ...a, ...patch })),
		changeParent: (patch: Partial<CampParent>) =>
			setAnswers((a) => ({ ...a, parent: { ...a.parent, ...patch } })),
		chooseChildType,
		chooseAthlete,
		steps,
		step,
		goTo: setStep,
		next: () => setStep(steps[position + 1]?.key ?? step),
		back: () => goBack(steps[position - 1]?.key ?? step),
		submit: verified.requestSubmit,
		/** For VerifyEmailDialog, which asks for the code when the email isn't verified yet. */
		emailCheck: verified.dialog,
		submitting,
		error,
		result,
	};
}
