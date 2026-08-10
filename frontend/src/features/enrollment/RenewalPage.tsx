import { useEffect, useState } from "react";
import { useNavigate, useParams } from "react-router";
import { fetchAthleteRenewalData } from "@/api/client";
import { Button, PageHero } from "@/components/ui";
import { useAthleteForm } from "@/hooks/useAthleteForm";
import { useEnrollmentFormState } from "@/hooks/useEnrollmentFormState";
import { useEnrollmentPersistence } from "@/hooks/useEnrollmentPersistence";
import { useEnrollmentSnapshots } from "@/hooks/useEnrollmentSnapshots";
import { useEnrollmentStepNavigation } from "@/hooks/useEnrollmentStepNavigation";
import { useStepHistory } from "@/hooks/useStepHistory";
import { t } from "@/i18n";
import { buildEnrollmentStepsProps } from "./buildEnrollmentStepsProps";
import { EnrollmentSteps } from "./components/EnrollmentSteps";
import { NAVIGABLE_STEPS } from "./enrollment.navigation";

export function RenewalPage() {
	const { id } = useParams<{ id: string }>();
	const navigate = useNavigate();
	const nav = useEnrollmentStepNavigation();
	const { step, setStep, showHoopiDialog, setShowHoopiDialog } = nav;
	const [loadingData, setLoadingData] = useState(true);
	const [loadError, setLoadError] = useState<string | null>(null);

	useStepHistory({ step, setStep, initialStep: "athlete", exitSteps: ["uploads"] });

	const athleteForm = useAthleteForm();
	const {
		form: athleteFormData,
		setForm: setAthleteForm,
		setForm,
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

	const { clearPersistedState, hydrated } = useEnrollmentPersistence({
		storageKey: `enrollment:renewal:${id}`,
		getSnapshot,
		restoreSnapshot,
		enabled: step !== "athlete",
	});

	// Load renewal data from API only if nothing was restored from localStorage
	useEffect(() => {
		if (!id || !hydrated) return;

		// If persistence restored data (step is not athlete), skip API fetch
		if (step !== "athlete" || athleteName) {
			setLoadingData(false);
			return;
		}

		setLoadingData(true);
		fetchAthleteRenewalData(id)
			.then((data) => {
				setForm({
					name: data.name,
					birthDate: data.birthDate,
					gender: data.gender,
					schoolYear: data.schoolYear ?? "",
					nif: data.nif ?? "",
					cc: data.cc ?? "",
					ccValidity: data.ccValidity ?? "",
					niss: data.niss ?? "",
					healthNumber: data.healthNumber ?? "",
					address: data.address ?? "",
					zipCode: data.zipCode ?? "",
					city: data.city ?? "",
					phone: data.phone ?? "",
					height: data.height?.toString() ?? "",
					weight: data.weight?.toString() ?? "",
					isCaldinhasStudent: data.caldinhasStudent,
				});
				setParentName(data.parent.name);
				setParentEmail(data.parent.email);
				setParentPhone(data.parent.phone ?? "");
				setParentNif(data.parent.nif ?? "");
				setParentCc(data.parent.cc ?? "");
				setParentCcValidity(data.parent.ccValidity ?? "");
				setParentRelation(mapRelation(data.parent.relation));
				setParentWhatsApp(data.parent.whatsAppConsent);
				setLoadError(null);
			})
			.catch((err) => {
				setLoadError(err instanceof Error ? err.message : t("enrollment.renewal.errorLoadAthlete"));
			})
			.finally(() => setLoadingData(false));
	}, [
		id,
		hydrated,
		step,
		athleteName,
		setForm,
		setParentName,
		setParentEmail,
		setParentPhone,
		setParentNif,
		setParentCc,
		setParentCcValidity,
		setParentRelation,
		setParentWhatsApp,
	]);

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
		onAthleteBack: () => navigate("/inscricoes/renovacao"),
		onConclude: () => navigate("/"),
		handleAthleteNext,
	});

	const pageHeader = (
		<PageHero
			image="/images/adcca/adcca10.jpg"
			title={t("enrollment.pageTitle")}
			subtitle={t("enrollment.season")}
		/>
	);

	if (loadingData) {
		return (
			<div>
				{pageHeader}
				<div className="container max-w-2xl py-10 text-center">
					<p className="text-sm text-text-light">{t("enrollment.renewal.loadingAthlete")}</p>
				</div>
			</div>
		);
	}

	if (loadError) {
		return (
			<div>
				{pageHeader}
				<div className="container max-w-2xl py-10 text-center space-y-4">
					<p className="text-sm text-red-500">{loadError}</p>
					<Button variant="ghost" onClick={() => navigate("/inscricoes/renovacao")}>
						{t("common.back")}
					</Button>
				</div>
			</div>
		);
	}

	return (
		<div>
			{pageHeader}

			<div className="container max-w-2xl py-10">
				<EnrollmentSteps {...stepsProps} />
			</div>
		</div>
	);
}

function mapRelation(backendRelation: string): string {
	const map: Record<string, string> = {
		PAI: "pai",
		MAE: "mae",
		TUTOR: "tutor",
		OUTRO: "outro",
	};
	return map[backendRelation] ?? "";
}
