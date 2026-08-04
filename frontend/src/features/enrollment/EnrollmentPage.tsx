import { useCallback, useState } from "react";
import { useNavigate } from "react-router-dom";
import { useAthleteForm } from "@/hooks/useAthleteForm.ts";
import { useEnrollmentFormState } from "@/hooks/useEnrollmentFormState";
import {
	type EnrollmentPersistedState,
	useEnrollmentPersistence,
} from "@/hooks/useEnrollmentPersistence";
import { t } from "@/i18n";
import { EnrollmentSteps } from "./components/EnrollmentSteps";
import type { Step } from "./enrollment.constants";

type NewEnrollmentStep = Exclude<Step, "type">;

const NEW_ENROLLMENT_STEPS: NewEnrollmentStep[] = [
	"athlete",
	"activities",
	"extra",
	"parent",
	"summary",
	"uploads",
];

export function EnrollmentPage() {
	const navigate = useNavigate();
	const [step, setStepRaw] = useState<NewEnrollmentStep>("athlete");
	const [maxStepIdx, setMaxStepIdx] = useState(0);
	const setStep = useCallback((s: NewEnrollmentStep) => {
		const idx = NEW_ENROLLMENT_STEPS.indexOf(s);
		setMaxStepIdx((prev) => Math.max(prev, idx));
		setStepRaw(s);
	}, []);
	const [showHoopiDialog, setShowHoopiDialog] = useState(false);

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
			if (data.step && NEW_ENROLLMENT_STEPS.includes(data.step as NewEnrollmentStep)) {
				setStep(data.step as NewEnrollmentStep);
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

	const { clearPersistedState } = useEnrollmentPersistence({
		storageKey: "enrollment:new",
		getSnapshot,
		restoreSnapshot,
	});

	function handleAthleteNext() {
		if (isHoopiEligible && !showHoopiDialog) {
			setShowHoopiDialog(true);
		} else {
			setShowHoopiDialog(false);
			setStep("activities");
		}
	}

	const STEP_BACK: Record<string, NewEnrollmentStep> = {
		activities: "athlete",
		extra: "activities",
		parent: "extra",
		summary: "parent",
	};

	const STEP_NEXT: Record<string, NewEnrollmentStep> = {
		athlete: "activities",
		activities: "extra",
		extra: "parent",
		parent: "summary",
	};

	return (
		<div>
			<section className="bg-primary py-10 text-center">
				<div className="container">
					<h1 className="font-display text-5xl font-semibold text-white">
						{t("enrollment.pageTitle")}
					</h1>
					<p className="mt-1 text-sm text-white/85">{t("enrollment.season")}</p>
				</div>
			</section>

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
					onAthleteBack={() => navigate("/inscricoes")}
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
