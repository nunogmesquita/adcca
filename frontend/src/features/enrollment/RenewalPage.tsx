import { useCallback, useEffect, useState } from "react";
import { useNavigate, useParams } from "react-router-dom";
import { fetchAthleteRenewalData } from "@/api/client";
import { Button } from "@/components/ui";
import { useAthleteForm } from "@/hooks/useAthleteForm";
import { useEnrollmentFormState } from "@/hooks/useEnrollmentFormState";
import {
	type EnrollmentPersistedState,
	useEnrollmentPersistence,
} from "@/hooks/useEnrollmentPersistence";
import { t } from "@/i18n";
import { EnrollmentSteps } from "./components/EnrollmentSteps";
import type { Step } from "./enrollment.constants";

type RenewalStep = Exclude<Step, "type">;

const RENEWAL_STEPS: RenewalStep[] = [
	"athlete",
	"activities",
	"extra",
	"parent",
	"summary",
	"uploads",
];

export function RenewalPage() {
	const { id } = useParams<{ id: string }>();
	const navigate = useNavigate();
	const [step, setStepRaw] = useState<RenewalStep>("athlete");
	const [maxStepIdx, setMaxStepIdx] = useState(0);
	const setStep = useCallback((s: RenewalStep) => {
		const idx = RENEWAL_STEPS.indexOf(s);
		setMaxStepIdx((prev) => Math.max(prev, idx));
		setStepRaw(s);
	}, []);
	const [showHoopiDialog, setShowHoopiDialog] = useState(false);
	const [loadingData, setLoadingData] = useState(true);
	const [loadError, setLoadError] = useState<string | null>(null);

	const {
		form: athleteForm,
		setForm: setAthleteForm,
		name: athleteName,
		setName: setAthleteName,
		birthDate,
		setBirthDate,
		schoolYear,
		setSchoolYear,
		gender: athleteGender,
		setGender: setAthleteGender,
		nif: athleteNif,
		setNif: setAthleteNif,
		cc: athleteCc,
		setCc: setAthleteCc,
		ccValidity: athleteCcValidity,
		setCcValidity: setAthleteCcValidity,
		niss: athleteNiss,
		setNiss: setAthleteNiss,
		healthNumber: athleteUtente,
		setHealthNumber: setAthleteUtente,
		address: athleteAddress,
		setAddress: setAthleteAddress,
		zipCode: athleteZipCode,
		setZipCode: setAthleteZipCode,
		city: athleteCity,
		setCity: setAthleteCity,
		height: athleteHeight,
		setHeight: setAthleteHeight,
		weight: athleteWeight,
		setWeight: setAthleteWeight,
		isCaldinhasStudent: isColegioStudent,
		setIsCaldinhasStudent: setIsColegioStudent,
		phone: athletePhone,
		setPhone: setAthletePhone,
		setForm,
	} = useAthleteForm();

	const {
		selections,
		setSelections,
		athleteShortName,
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
		submissionResult,
		activities,
		activitiesLoading,
		birthYear,
		isHoopiEligible,
		submitting,
		submitError,
		handleSubmit,
	} = useEnrollmentFormState({
		schoolYear,
		athleteName,
		birthDate,
		onSubmitSuccess: () => {
			clearPersistedState();
			setStep("uploads");
		},
	});

	// Persistence
	const getSnapshot = useCallback(
		(): EnrollmentPersistedState => ({
			step,
			athlete: athleteForm,
			parent: {
				name: parentName,
				email: parentEmail,
				phone: parentPhone,
				nif: parentNif,
				cc: parentCc,
				ccValidity: parentCcValidity,
				relation: parentRelation,
				whatsApp: parentWhatsApp,
			},
			selections,
			hasSibling,
			siblingName,
			isCoachChild,
			consentCancel,
			consentData,
			consentImage,
			observations,
		}),
		[
			step,
			athleteForm,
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
		],
	);

	const restoreSnapshot = useCallback(
		(data: EnrollmentPersistedState) => {
			if (data.step && RENEWAL_STEPS.includes(data.step as RenewalStep)) {
				setStep(data.step as RenewalStep);
			}
			if (data.athlete) setAthleteForm(data.athlete);
			if (data.parent) {
				setParentName(data.parent.name);
				setParentEmail(data.parent.email);
				setParentPhone(data.parent.phone);
				setParentNif(data.parent.nif);
				setParentCc(data.parent.cc);
				setParentCcValidity(data.parent.ccValidity);
				setParentRelation(data.parent.relation);
				setParentWhatsApp(data.parent.whatsApp);
			}
			if (data.selections) setSelections(data.selections);
			if (data.hasSibling !== undefined) setHasSibling(data.hasSibling);
			if (data.siblingName !== undefined) setSiblingName(data.siblingName);
			if (data.isCoachChild !== undefined) setIsCoachChild(data.isCoachChild);
			if (data.consentCancel !== undefined) setConsentCancel(data.consentCancel);
			if (data.consentData !== undefined) setConsentData(data.consentData);
			if (data.consentImage !== undefined) setConsentImage(data.consentImage);
			if (data.observations !== undefined) setObservations(data.observations);
		},
		[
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
			setStep,
		],
	);

	const { clearPersistedState, hydrated } = useEnrollmentPersistence({
		storageKey: `enrollment:renewal:${id}`,
		getSnapshot,
		restoreSnapshot,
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
		if (isHoopiEligible && !showHoopiDialog) {
			setShowHoopiDialog(true);
		} else {
			setShowHoopiDialog(false);
			setStep("activities");
		}
	}

	const STEP_BACK: Record<string, RenewalStep> = {
		activities: "athlete",
		extra: "activities",
		parent: "extra",
		summary: "parent",
	};

	const STEP_NEXT: Record<string, RenewalStep> = {
		athlete: "activities",
		activities: "extra",
		extra: "parent",
		parent: "summary",
	};

	const pageHeader = (
		<section className="bg-primary py-10 text-center">
			<div className="container">
				<h1 className="font-display text-5xl font-semibold text-white">
					{t("enrollment.pageTitle")}
				</h1>
				<p className="mt-1 text-sm text-white/85">{t("enrollment.season")}</p>
			</div>
		</section>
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
				<EnrollmentSteps
					step={step}
					maxStepIdx={maxStepIdx}
					onStepClick={setStep as (s: Step) => void}
					showHoopiDialog={showHoopiDialog}
					onHoopiClose={() => {
						setShowHoopiDialog(false);
						setStep("activities");
					}}
					athlete={{
						name: athleteName,
						setName: setAthleteName,
						birthDate,
						setBirthDate,
						schoolYear,
						setSchoolYear,
						gender: athleteGender,
						setGender: setAthleteGender,
						nif: athleteNif,
						setNif: setAthleteNif,
						cc: athleteCc,
						setCc: setAthleteCc,
						ccValidity: athleteCcValidity,
						setCcValidity: setAthleteCcValidity,
						niss: athleteNiss,
						setNiss: setAthleteNiss,
						utente: athleteUtente,
						setUtente: setAthleteUtente,
						address: athleteAddress,
						setAddress: setAthleteAddress,
						zipCode: athleteZipCode,
						setZipCode: setAthleteZipCode,
						city: athleteCity,
						setCity: setAthleteCity,
						height: athleteHeight,
						setHeight: setAthleteHeight,
						weight: athleteWeight,
						setWeight: setAthleteWeight,
						isColegioStudent,
						setIsColegioStudent,
						phone: athletePhone,
						setPhone: setAthletePhone,
						shortName: athleteShortName,
					}}
					activities={activities}
					activitiesLoading={activitiesLoading}
					birthYear={birthYear}
					selections={selections}
					setSelections={setSelections}
					hasSibling={hasSibling}
					setHasSibling={setHasSibling}
					siblingName={siblingName}
					setSiblingName={setSiblingName}
					isCoachChild={isCoachChild}
					setIsCoachChild={setIsCoachChild}
					parent={{
						name: parentName,
						setName: setParentName,
						email: parentEmail,
						setEmail: setParentEmail,
						phone: parentPhone,
						setPhone: setParentPhone,
						nif: parentNif,
						setNif: setParentNif,
						cc: parentCc,
						setCc: setParentCc,
						ccValidity: parentCcValidity,
						setCcValidity: setParentCcValidity,
						relation: parentRelation,
						setRelation: setParentRelation,
						whatsApp: parentWhatsApp,
						setWhatsApp: setParentWhatsApp,
					}}
					consentCancel={consentCancel}
					setConsentCancel={setConsentCancel}
					consentData={consentData}
					setConsentData={setConsentData}
					consentImage={consentImage}
					setConsentImage={setConsentImage}
					observations={observations}
					setObservations={setObservations}
					submitting={submitting}
					submitError={submitError}
					onSubmit={() =>
						handleSubmit({
							athlete: {
								name: athleteName,
								birthDate,
								gender: athleteGender,
								schoolYear,
								nif: athleteNif,
								cc: athleteCc,
								ccValidity: athleteCcValidity,
								niss: athleteNiss,
								healthNumber: athleteUtente,
								address: athleteAddress,
								zipCode: athleteZipCode,
								city: athleteCity,
								phone: athletePhone,
								height: athleteHeight,
								weight: athleteWeight,
								isCaldinhasStudent: isColegioStudent,
							},
							parent: {
								name: parentName,
								email: parentEmail,
								phone: parentPhone,
								nif: parentNif,
								cc: parentCc,
								ccValidity: parentCcValidity,
								relation: parentRelation,
								whatsApp: parentWhatsApp,
							},
							selections,
							hasSibling,
							isCoachChild,
							consentCancel,
							consentData,
							consentImage,
							observations,
						})
					}
					onAthleteBack={() => navigate("/inscricoes/renovacao")}
					onStepBack={(s) => setStep(STEP_BACK[s] ?? "athlete")}
					onStepNext={(s) => {
						if (s === "athlete") {
							handleAthleteNext();
							return;
						}
						setStep(STEP_NEXT[s] ?? "activities");
					}}
					submissionResult={submissionResult}
					onConclude={() => navigate("/")}
				/>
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
