import { useAthleteForm } from "@/hooks/useAthleteForm";
import { useEnrollmentFormState } from "@/hooks/useEnrollmentFormState";
import { useEnrollmentStepNavigation } from "@/hooks/useEnrollmentStepNavigation";
import { useStepHistory } from "@/hooks/useStepHistory";

interface UseEnrollmentPageStateOptions {
	/** If provided, submission uses the renewal endpoint */
	renewalAthleteId?: string;
}

/**
 * Encapsulates the shared enrollment form wiring used by both
 * EnrollmentPage and RenewalPage: step navigation, athlete form and
 * form state.
 */
export function useEnrollmentPageState({ renewalAthleteId }: UseEnrollmentPageStateOptions = {}) {
	const stepNavigation = useEnrollmentStepNavigation();
	const { step, setStep } = stepNavigation;

	const goBack = useStepHistory({
		step,
		setStep,
		initialStep: "activities",
		exitSteps: ["uploads"],
	});
	const nav = { ...stepNavigation, goBack };

	const athleteForm = useAthleteForm();
	const { schoolYear, name: athleteName, birthDate } = athleteForm;

	const formState = useEnrollmentFormState({
		schoolYear,
		athleteName,
		birthDate,
		onSubmitSuccess: () => setStep("uploads"),
		renewalAthleteId,
	});

	return { nav, athleteForm, formState };
}
