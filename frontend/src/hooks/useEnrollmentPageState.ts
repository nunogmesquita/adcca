import { NAVIGABLE_STEPS } from "@/features/enrollment/enrollment.navigation";
import { useAthleteForm } from "@/hooks/useAthleteForm";
import { useEnrollmentFormState } from "@/hooks/useEnrollmentFormState";
import { useEnrollmentPersistence } from "@/hooks/useEnrollmentPersistence";
import { useEnrollmentSnapshots } from "@/hooks/useEnrollmentSnapshots";
import { useEnrollmentStepNavigation } from "@/hooks/useEnrollmentStepNavigation";
import { useStepHistory } from "@/hooks/useStepHistory";

interface UseEnrollmentPageStateOptions {
	storageKey: string;
	/** If provided, submission uses the renewal endpoint */
	renewalAthleteId?: string;
}

/**
 * Encapsulates the shared enrollment form wiring used by both
 * EnrollmentPage and RenewalPage: step navigation, athlete form,
 * form state, snapshots, and localStorage persistence.
 */
export function useEnrollmentPageState({
	storageKey,
	renewalAthleteId,
}: UseEnrollmentPageStateOptions) {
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
	const {
		form: athleteFormData,
		setForm: setAthleteForm,
		schoolYear,
		name: athleteName,
		birthDate,
	} = athleteForm;

	const formState = useEnrollmentFormState({
		schoolYear,
		athleteName,
		birthDate,
		onSubmitSuccess: () => {
			clearPersistedState();
			setStep("uploads");
		},
		renewalAthleteId,
	});

	const {
		selections,
		setSelections,
		hasSibling,
		setHasSibling,
		siblingName,
		setSiblingName,
		isCoachChild,
		setIsCoachChild,
		parentName,
		setParentName,
		parentEmail,
		setParentEmail,
		parentPhone,
		setParentPhone,
		parentNif,
		setParentNif,
		parentCc,
		setParentCc,
		parentCcValidity,
		setParentCcValidity,
		parentRelation,
		setParentRelation,
		parentWhatsApp,
		setParentWhatsApp,
		consentCancel,
		setConsentCancel,
		consentData,
		setConsentData,
		consentImage,
		consentPhysical,
		consentParentHeights,
		setConsentImage,
		setConsentPhysical,
		setConsentParentHeights,
		observations,
		setObservations,
	} = formState;

	// Persistence
	const { getSnapshot, restoreSnapshot } = useEnrollmentSnapshots(
		{
			step,
			athleteForm: athleteFormData,
			parentName,
			parentEmail,
			parentPhone,
			parentNif,
			parentCc,
			parentCcValidity,
			parentRelation,
			parentWhatsApp,
			selections,
			hasSibling,
			siblingName,
			isCoachChild,
			consentCancel,
			consentData,
			consentImage,
			consentPhysical,
			consentParentHeights,
			observations,
		},
		{
			validSteps: NAVIGABLE_STEPS,
			setStep: setStep as (s: string) => void,
			setAthleteForm,
			setParentName,
			setParentEmail,
			setParentPhone,
			setParentNif,
			setParentCc,
			setParentCcValidity,
			setParentRelation,
			setParentWhatsApp,
			setSelections,
			setHasSibling,
			setSiblingName,
			setIsCoachChild,
			setConsentCancel,
			setConsentData,
			setConsentImage,
			setConsentPhysical,
			setConsentParentHeights,
			setObservations,
		},
	);

	const { clearPersistedState, hydrated } = useEnrollmentPersistence({
		storageKey,
		getSnapshot,
		restoreSnapshot,
		enabled: step !== "activities",
	});

	return {
		nav,
		athleteForm,
		formState,
		clearPersistedState,
		hydrated,
	};
}
