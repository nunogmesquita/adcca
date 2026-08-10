import { useNavigate } from "react-router";
import { PageHero } from "@/components/ui";
import { useAthleteForm } from "@/hooks/useAthleteForm.ts";
import { useEnrollmentFormState } from "@/hooks/useEnrollmentFormState";
import { useEnrollmentPersistence } from "@/hooks/useEnrollmentPersistence";
import { useEnrollmentSnapshots } from "@/hooks/useEnrollmentSnapshots";
import { useEnrollmentStepNavigation } from "@/hooks/useEnrollmentStepNavigation";
import { useStepHistory } from "@/hooks/useStepHistory";
import { t } from "@/i18n";
import { buildEnrollmentStepsProps } from "./buildEnrollmentStepsProps";
import { EnrollmentSteps } from "./components/EnrollmentSteps";
import { NAVIGABLE_STEPS } from "./enrollment.navigation";

export function EnrollmentPage() {
	const navigate = useNavigate();
	const nav = useEnrollmentStepNavigation();
	const { step, setStep, showHoopiDialog, setShowHoopiDialog } = nav;

	useStepHistory({ step, setStep, initialStep: "athlete", exitSteps: ["uploads"] });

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
		setConsentImage,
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
			setObservations,
		},
	);

	const { clearPersistedState } = useEnrollmentPersistence({
		storageKey: "enrollment:new",
		getSnapshot,
		restoreSnapshot,
		enabled: step !== "athlete",
	});

	function handleAthleteNext() {
		if (formState.isHoopiEligible && !showHoopiDialog) {
			setShowHoopiDialog(true);
		} else {
			setShowHoopiDialog(false);
			setStep("activities");
		}
	}

	const stepsProps = buildEnrollmentStepsProps({
		nav,
		athleteForm,
		formState,
		onAthleteBack: () => navigate("/inscricoes"),
		onConclude: () => navigate("/"),
		handleAthleteNext,
	});

	return (
		<div>
			<PageHero
				image="/images/adcca/adcca10.jpg"
				title={t("enrollment.pageTitle")}
				subtitle={t("enrollment.season")}
			/>

			<div className="container max-w-2xl py-10">
				<EnrollmentSteps {...stepsProps} />
			</div>
		</div>
	);
}
