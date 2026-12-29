import { useState } from "react";
import {
	type AthleteRenewalData,
	type EnrollmentSubmissionResponse,
	submitEnrollment,
	submitRenewal,
} from "@/api/client";
import { ApiError } from "@/api/http";
import { getParentVerificationToken } from "@/api/parentVerification";
import { useStepHistory } from "@/hooks/useStepHistory";
import { t } from "@/i18n";
import { errorMessage } from "@/utils/errorMessage";
import {
	type AthleteAnswers,
	EMPTY_ANSWERS,
	type EnrollmentAnswers,
	type ParentAnswers,
	renewalAnswers,
	toEnrollmentRequest,
} from "./enrollmentAnswers";
import { ENROLLMENT_STEPS, type EnrollmentStep } from "./enrollmentSteps";

/** Why the server refused the form; [fieldErrors] by field path, empty when it isn't about a field. */
export interface SubmitFailure {
	message: string;
	fieldErrors: Record<string, string>;
}

export type Enrollment = ReturnType<typeof useEnrollment>;

/**
 * A season's sign-up while it is filled in: the answers, the step on screen and how sending it
 * went. With the record of an athlete already on file ([renewal]) it starts from that record and
 * renews it.
 */
export function useEnrollment(renewal?: AthleteRenewalData) {
	const [answers, setAnswers] = useState<EnrollmentAnswers>(() =>
		renewal ? renewalAnswers(renewal) : EMPTY_ANSWERS,
	);
	const [step, setStep] = useState<EnrollmentStep>(ENROLLMENT_STEPS[0]);
	const [furthestStep, setFurthestStep] = useState(0);
	const [submitting, setSubmitting] = useState(false);
	const [failure, setFailure] = useState<SubmitFailure | null>(null);
	const [result, setResult] = useState<EnrollmentSubmissionResponse | null>(null);
	// One key per filled-in form: a resend after a dropped connection is the same sign-up.
	const [idempotencyKey] = useState(() => crypto.randomUUID());

	function goTo(target: EnrollmentStep) {
		setFurthestStep((reached) => Math.max(reached, ENROLLMENT_STEPS.indexOf(target)));
		setStep(target);
	}
	const goBack = useStepHistory({
		step,
		setStep: goTo,
		initialStep: ENROLLMENT_STEPS[0],
		exitSteps: ["uploads"],
	});
	const position = ENROLLMENT_STEPS.indexOf(step);

	async function submit() {
		setSubmitting(true);
		setFailure(null);
		const request = toEnrollmentRequest(answers);
		const token = getParentVerificationToken();
		try {
			setResult(
				renewal
					? await submitRenewal({ ...request, athleteId: renewal.id }, token)
					: await submitEnrollment(request, token, idempotencyKey),
			);
			goTo("uploads");
		} catch (err) {
			// The field errors are listed one by one, so the message keeps to the general summary.
			setFailure(
				err instanceof ApiError
					? { message: err.detail, fieldErrors: err.fieldErrors ?? {} }
					: { message: errorMessage(err, t("enrollment.submitError")), fieldErrors: {} },
			);
		} finally {
			setSubmitting(false);
		}
	}

	return {
		renewal,
		answers,
		change: (patch: Partial<EnrollmentAnswers>) => setAnswers((a) => ({ ...a, ...patch })),
		changeAthlete: (patch: Partial<AthleteAnswers>) =>
			setAnswers((a) => ({ ...a, athlete: { ...a.athlete, ...patch } })),
		changeParent: (patch: Partial<ParentAnswers>) =>
			setAnswers((a) => ({ ...a, parent: { ...a.parent, ...patch } })),
		step,
		furthestStep,
		goTo,
		next: () => goTo(ENROLLMENT_STEPS[position + 1] ?? step),
		back: () => goBack(ENROLLMENT_STEPS[position - 1] ?? step),
		submit,
		submitting,
		failure,
		result,
	};
}
