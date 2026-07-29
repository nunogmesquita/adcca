import { useEffect, useState } from "react";
import { useNavigate, useParams } from "react-router-dom";
import { fetchAthleteRenewalData } from "@/api/client";
import { useActivityGroups } from "@/hooks/useActivityGroups";
import { useAthleteForm } from "@/hooks/useAthleteForm";
import { useEnrollmentSubmit } from "@/hooks/useEnrollmentSubmit";
import { EnrollmentSteps } from "./components/EnrollmentSteps";
import type { Step } from "./enrollment.constants";
import { HOOPI_SCHOOL_KEYS } from "./enrollment.constants";
import { enrollmentTexts as t } from "./enrollment.texts";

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
	const setStep = (s: RenewalStep) => {
		const idx = RENEWAL_STEPS.indexOf(s);
		setMaxStepIdx((prev) => Math.max(prev, idx));
		setStepRaw(s);
	};
	const [showHoopiDialog, setShowHoopiDialog] = useState(false);
	const [loadingData, setLoadingData] = useState(true);
	const [loadError, setLoadError] = useState<string | null>(null);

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
		setForm,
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

	useEffect(() => {
		if (!id) return;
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
					isCaldinhasStudent: data.isCaldinhasStudent,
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
				setLoadError(err instanceof Error ? err.message : "Erro ao carregar dados do atleta");
			})
			.finally(() => setLoadingData(false));
	}, [id, setForm]);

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
				<h1 className="font-display text-5xl font-semibold text-white">{t.pageTitle}</h1>
				<p className="mt-1 text-sm text-white/85">{t.season}</p>
			</div>
		</section>
	);

	if (loadingData) {
		return (
			<div>
				{pageHeader}
				<div className="container max-w-2xl py-10 text-center">
					<p className="text-sm text-text-light">{t.renewal.loadingAthlete}</p>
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
					<button
						type="button"
						onClick={() => navigate("/inscricoes/renovacao")}
						className="text-sm font-medium text-primary hover:underline cursor-pointer"
					>
						{t.navigation.back}
					</button>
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
