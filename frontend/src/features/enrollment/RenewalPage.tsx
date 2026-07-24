import { useEffect, useState } from "react";
import { useNavigate, useParams } from "react-router-dom";
import type { CreateEnrollmentRequest } from "@/api/client";
import { fetchAthleteRenewalData, submitEnrollment } from "@/api/client";
import { useActivityGroups } from "@/hooks/useActivityGroups";
import { useAthleteForm } from "@/hooks/useAthleteForm";
import { HoopiDialog } from "./components/HoopiDialog";
import { StepIndicator } from "./components/StepIndicator";
import type { Step } from "./enrollment.constants";
import { HOOPI_SCHOOL_KEYS } from "./enrollment.constants";
import { enrollmentTexts as t } from "./enrollment.texts";
import { StepActivities } from "./steps/StepActivities";
import { StepAthlete } from "./steps/StepAthlete";
import { StepExtra } from "./steps/StepExtra";
import { StepParent } from "./steps/StepParent";
import { StepSummary } from "./steps/StepSummary";
import { StepUploads } from "./steps/StepUploads";

type RenewalStep = Exclude<Step, "type">;

const RENEWAL_STEPS: RenewalStep[] = [
	"athlete",
	"activities",
	"extra",
	"parent",
	"uploads",
	"summary",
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
	const [submitting, setSubmitting] = useState(false);
	const [submitError, setSubmitError] = useState<string | null>(null);
	const [submitted, setSubmitted] = useState(false);
	const [submissionResult, setSubmissionResult] = useState<{
		athleteId: string;
		parentId: string;
	} | null>(null);

	const { activities, loading } = useActivityGroups();

	const birthYear = birthDate ? new Date(birthDate).getFullYear() : null;
	const isHoopiEligible = HOOPI_SCHOOL_KEYS.includes(schoolYear);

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

	async function handleSubmit() {
		setSubmitting(true);
		setSubmitError(null);

		const RELATION_MAP: Record<string, string> = {
			pai: "PAI",
			mae: "MAE",
			tutor: "TUTOR",
			outro: "OUTRO",
		};

		const request: CreateEnrollmentRequest = {
			athlete: {
				name: athleteName.trim(),
				birthDate: birthDate,
				gender: athleteGender,
				schoolYear: schoolYear,
				nif: athleteNif || undefined,
				cc: athleteCc || undefined,
				ccValidity: athleteCcValidity || undefined,
				niss: athleteNiss || undefined,
				healthNumber: athleteUtente || undefined,
				address: athleteAddress || undefined,
				zipCode: athleteZipCode || undefined,
				city: athleteCity || undefined,
				phone: athletePhone || undefined,
				height: athleteHeight ? Number.parseInt(athleteHeight, 10) : undefined,
				weight: athleteWeight ? Number.parseInt(athleteWeight, 10) : undefined,
				isCaldinhasStudent: isColegioStudent === true,
			},
			parent: {
				name: parentName.trim(),
				email: parentEmail.trim().toLowerCase(),
				phone: parentPhone,
				nif: parentNif || undefined,
				cc: parentCc || undefined,
				ccValidity: parentCcValidity || undefined,
				relation: RELATION_MAP[parentRelation] || "OUTRO",
				whatsAppConsent: parentWhatsApp === true,
			},
			selections: selections,
			hasSibling: hasSibling === true,
			isCoachChild: isCoachChild === true,
			consentCancel,
			consentData,
			consentImage: consentImage || undefined,
			observations: observations.trim() || undefined,
		};

		try {
			const result = await submitEnrollment(request);
			setSubmissionResult({ athleteId: result.athleteId, parentId: result.parentId });
			setSubmitted(true);
		} catch (err) {
			setSubmitError(err instanceof Error ? err.message : "Erro ao submeter inscrição");
		} finally {
			setSubmitting(false);
		}
	}

	if (loadingData) {
		return (
			<div>
				<section className="bg-primary py-10 text-center">
					<div className="container">
						<h1 className="font-display text-5xl font-semibold text-white">{t.pageTitle}</h1>
						<p className="mt-1 text-sm text-white/85">{t.season}</p>
					</div>
				</section>
				<div className="container max-w-2xl py-10 text-center">
					<p className="text-sm text-text-light">{t.renewal.loadingAthlete}</p>
				</div>
			</div>
		);
	}

	if (loadError) {
		return (
			<div>
				<section className="bg-primary py-10 text-center">
					<div className="container">
						<h1 className="font-display text-5xl font-semibold text-white">{t.pageTitle}</h1>
						<p className="mt-1 text-sm text-white/85">{t.season}</p>
					</div>
				</section>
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
			<section className="bg-primary py-10 text-center">
				<div className="container">
					<h1 className="font-display text-5xl font-semibold text-white">{t.pageTitle}</h1>
					<p className="mt-1 text-sm text-white/85">{t.season}</p>
				</div>
			</section>

			<div className="container max-w-2xl py-10">
				<StepIndicator
					current={step}
					maxStepIdx={maxStepIdx}
					onStepClick={setStep as (s: Step) => void}
				/>

				{step === "athlete" && (
					<>
						{showHoopiDialog && (
							<HoopiDialog
								onClose={() => {
									setShowHoopiDialog(false);
									setStep("activities");
								}}
							/>
						)}
						{!showHoopiDialog && (
							<StepAthlete
								name={athleteName}
								setName={setAthleteName}
								birthDate={birthDate}
								setBirthDate={setBirthDate}
								schoolYear={schoolYear}
								setSchoolYear={setSchoolYear}
								gender={athleteGender}
								setGender={setAthleteGender}
								nif={athleteNif}
								setNif={setAthleteNif}
								cc={athleteCc}
								setCc={setAthleteCc}
								ccValidity={athleteCcValidity}
								setCcValidity={setAthleteCcValidity}
								niss={athleteNiss}
								setNiss={setAthleteNiss}
								utente={athleteUtente}
								setUtente={setAthleteUtente}
								address={athleteAddress}
								setAddress={setAthleteAddress}
								zipCode={athleteZipCode}
								setZipCode={setAthleteZipCode}
								city={athleteCity}
								setCity={setAthleteCity}
								height={athleteHeight}
								setHeight={setAthleteHeight}
								weight={athleteWeight}
								setWeight={setAthleteWeight}
								isColegioStudent={isColegioStudent}
								setIsColegioStudent={setIsColegioStudent}
								athletePhone={athletePhone}
								setAthletePhone={setAthletePhone}
								activities={activities}
								onBack={() => navigate("/inscricoes/renovacao")}
								onNext={handleAthleteNext}
							/>
						)}
					</>
				)}

				{step === "activities" && (
					<StepActivities
						activities={activities}
						loading={loading}
						birthYear={birthYear}
						schoolYear={schoolYear}
						selections={selections}
						setSelections={setSelections}
						athleteName={athleteShortName}
						athleteGender={athleteGender}
						onBack={() => setStep("athlete")}
						onNext={() => setStep("extra")}
					/>
				)}

				{step === "extra" && (
					<StepExtra
						hasSibling={hasSibling}
						setHasSibling={setHasSibling}
						siblingName={siblingName}
						setSiblingName={setSiblingName}
						isCoachChild={isCoachChild}
						setIsCoachChild={setIsCoachChild}
						athleteName={athleteShortName}
						athleteGender={athleteGender}
						onBack={() => setStep("activities")}
						onNext={() => setStep("parent")}
					/>
				)}

				{step === "parent" && (
					<StepParent
						name={parentName}
						setName={setParentName}
						email={parentEmail}
						setEmail={setParentEmail}
						phone={parentPhone}
						setPhone={setParentPhone}
						nif={parentNif}
						setNif={setParentNif}
						cc={parentCc}
						setCc={setParentCc}
						ccValidity={parentCcValidity}
						setCcValidity={setParentCcValidity}
						relation={parentRelation}
						setRelation={setParentRelation}
						whatsApp={parentWhatsApp}
						setWhatsApp={setParentWhatsApp}
						athleteName={athleteShortName}
						athleteGender={athleteGender}
						onBack={() => setStep("extra")}
						onNext={() => setStep("uploads")}
					/>
				)}

				{step === "uploads" && (
					<StepUploads
						athleteName={athleteShortName}
						athleteGender={athleteGender}
						onBack={() => setStep("parent")}
						onNext={() => setStep("summary")}
					/>
				)}

				{step === "summary" && (
					<StepSummary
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
						submitted={submitted}
						submissionResult={submissionResult}
						athleteName={athleteShortName}
						athleteGender={athleteGender}
						onSubmit={handleSubmit}
						onBack={() => setStep("uploads")}
					/>
				)}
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
