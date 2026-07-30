import { useState } from "react";
import { useNavigate } from "react-router-dom";
import { useActivityGroups } from "@/hooks/useActivityGroups";
import { useAthleteForm } from "@/hooks/useAthleteForm.ts";
import { useEnrollmentSubmit } from "@/hooks/useEnrollmentSubmit";
import { EnrollmentSteps } from "./components/EnrollmentSteps";
import type { Step } from "./enrollment.constants";
import { HOOPI_SCHOOL_KEYS } from "./enrollment.constants";
import { enrollmentTexts as t } from "./enrollment.texts";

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
	const setStep = (s: NewEnrollmentStep) => {
		const idx = NEW_ENROLLMENT_STEPS.indexOf(s);
		setMaxStepIdx((prev) => Math.max(prev, idx));
		setStepRaw(s);
	};
	const [showHoopiDialog, setShowHoopiDialog] = useState(false);

	const {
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

	const [selections, setSelections] = useState<{ sport: string; level: string }[]>([]);

	const athleteShortName = (() => {
		const parts = athleteName.trim().split(/\s+/);
		return parts.length > 1 ? `${parts[0]} ${parts[parts.length - 1]}` : athleteName;
	})();

	const [hasSibling, setHasSibling] = useState<boolean | null>(null);
	const [siblingName, setSiblingName] = useState("");
	const [isCoachChild, setIsCoachChild] = useState<boolean | null>(null);

	const [parentName, setParentName] = useState("");
	const [parentEmail, setParentEmail] = useState("");
	const [parentPhone, setParentPhone] = useState("");
	const [parentNif, setParentNif] = useState("");
	const [parentCc, setParentCc] = useState("");
	const [parentCcValidity, setParentCcValidity] = useState("");
	const [parentRelation, setParentRelation] = useState("");
	const [parentWhatsApp, setParentWhatsApp] = useState<boolean | null>(null);

	const [consentCancel, setConsentCancel] = useState(false);
	const [consentData, setConsentData] = useState(false);
	const [consentImage, setConsentImage] = useState(false);
	const [observations, setObservations] = useState("");
	const [submissionResult, setSubmissionResult] = useState<{
		athleteId: string;
		parentId: string;
	} | null>(null);

	const { activities, loading } = useActivityGroups();
	const birthYear = birthDate ? new Date(birthDate).getFullYear() : null;
	const isHoopiEligible = HOOPI_SCHOOL_KEYS.includes(schoolYear);

	const { submitting, submitError, handleSubmit } = useEnrollmentSubmit((athleteId, parentId) => {
		setSubmissionResult({ athleteId, parentId });
		setStep("uploads");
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
					<h1 className="font-display text-5xl font-semibold text-white">{t.pageTitle}</h1>
					<p className="mt-1 text-sm text-white/85">{t.season}</p>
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
					activitiesLoading={loading}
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
				/>
			</div>
		</div>
	);
}
