import { useCallback, useEffect, useMemo, useState } from "react";
import { useNavigate } from "react-router";
import type { AthleteSearchResult } from "@/api/client";
import {
	FERIAS_TYPE_LABELS,
	FERIAS_TYPES,
	type FeriasDesportivasEdition,
	type FeriasDesportivasType,
	fetchAllFeriasDesportivasEditions,
	fetchOpenFeriasDesportivasEditions,
	submitFeriasDesportivasEnrollment,
} from "@/api/feriasDesportivas";
import { getParentVerificationToken } from "@/api/parentVerification";
import { EnrollmentSuccess, FormPageHeader, Stepper } from "@/components/form";
import { Badge } from "@/components/ui";
import { ProgramEnrollment } from "@/features/programs/ProgramEnrollment";
import { isProgramStep, programSteps } from "@/features/shared/programSteps";
import { VerifiedAthleteStep } from "@/features/shared/steps/VerifiedAthleteStep";
import { useFormPersistence } from "@/hooks/useFormPersistence";
import { useStepHistory } from "@/hooks/useStepHistory";
import { t } from "@/i18n";
import { spotsLeft } from "@/utils/capacity";
import { StepChildInfo } from "./steps/StepChildInfo";
import { StepChildType } from "./steps/StepChildType";
import { StepDaySelect } from "./steps/StepDaySelect";
import { StepFeriasSummary } from "./steps/StepFeriasSummary";
import { StepParentInfo } from "./steps/StepParentInfo";

type Step =
	| "editionCards"
	| "childType"
	| "athleteSearch"
	| "childInfo"
	| "parent"
	| "edition"
	| "summary"
	| "success";

interface FeriasFormState {
	step: Step;
	isAdccaAthlete: boolean;
	athleteId: string | null;
	childName: string;
	childBirthDate: string;
	parentName: string;
	parentEmail: string;
	parentPhone: string;
	selectedEditionId: string | null;
	selectedDays: string[];
	observations: string;
}

export function FeriasDesportivasEnrollmentPage() {
	const navigate = useNavigate();
	const [step, setStep] = useState<Step>("editionCards");
	const [isAdccaAthlete, setIsAdccaAthlete] = useState(false);

	useStepHistory({ step, setStep, initialStep: "editionCards", exitSteps: ["success"] });

	// Child data
	const [childName, setChildName] = useState("");
	const [childBirthDate, setChildBirthDate] = useState("");
	const [athleteId, setAthleteId] = useState<string | null>(null);

	// Parent data
	const [parentName, setParentName] = useState("");
	const [parentEmail, setParentEmail] = useState("");
	const [parentPhone, setParentPhone] = useState("");

	// Edition + days
	const [allEditions, setAllEditions] = useState<FeriasDesportivasEdition[]>([]);
	const [openEditions, setOpenEditions] = useState<FeriasDesportivasEdition[]>([]);
	const [selectedEditionId, setSelectedEditionId] = useState<string | null>(null);
	const [selectedDays, setSelectedDays] = useState<string[]>([]);
	const [observations, setObservations] = useState("");

	// Submission
	const [submitting, setSubmitting] = useState(false);
	const [submitError, setSubmitError] = useState<string | null>(null);

	// Persistence
	const formState: FeriasFormState = useMemo(
		() => ({
			step,
			isAdccaAthlete,
			athleteId,
			childName,
			childBirthDate,
			parentName,
			parentEmail,
			parentPhone,
			selectedEditionId,
			selectedDays,
			observations,
		}),
		[
			step,
			isAdccaAthlete,
			athleteId,
			childName,
			childBirthDate,
			parentName,
			parentEmail,
			parentPhone,
			selectedEditionId,
			selectedDays,
			observations,
		],
	);

	const restoreState = useCallback((data: FeriasFormState) => {
		if (data.step && data.step !== "success") setStep(data.step);
		setIsAdccaAthlete(data.isAdccaAthlete ?? false);
		setAthleteId(data.athleteId ?? null);
		setChildName(data.childName ?? "");
		setChildBirthDate(data.childBirthDate ?? "");
		setParentName(data.parentName ?? "");
		setParentEmail(data.parentEmail ?? "");
		setParentPhone(data.parentPhone ?? "");
		setSelectedEditionId(data.selectedEditionId ?? null);
		setSelectedDays(data.selectedDays ?? []);
		setObservations(data.observations ?? "");
	}, []);

	const { clearPersistedState } = useFormPersistence<FeriasFormState>(
		"enrollment:ferias",
		formState,
		restoreState,
		{ enabled: step !== "editionCards" },
	);

	useEffect(() => {
		// Fetch all editions (open + closed) for the card view
		fetchAllFeriasDesportivasEditions()
			.then(setAllEditions)
			.catch(() => setAllEditions([]));

		// Fetch open editions for the tier selection step
		fetchOpenFeriasDesportivasEditions()
			.then(setOpenEditions)
			.catch(() => setOpenEditions([]));
	}, []);

	function handleEditionCardSelect(edition: FeriasDesportivasEdition) {
		setSelectedEditionId(edition.id);
		setSelectedDays([]);
		setStep("childType");
	}

	function handleChildTypeSelect(isExisting: boolean) {
		setIsAdccaAthlete(isExisting);
		if (!isExisting) setAthleteId(null);
		setStep(isExisting ? "athleteSearch" : "childInfo");
	}

	function handleAthleteFound(athlete: AthleteSearchResult) {
		setAthleteId(athlete.id);
		setChildName(athlete.name);
		setChildBirthDate(athlete.birthDate);
		setStep("edition");
	}

	async function handleSubmit() {
		if (!selectedEditionId) return;
		setSubmitting(true);
		setSubmitError(null);
		try {
			await submitFeriasDesportivasEnrollment(
				{
					editionId: selectedEditionId,
					childName,
					childBirthDate,
					selectedDays,
					observations: observations || undefined,
					athleteId: athleteId || undefined,
					parentName: parentName || undefined,
					parentEmail: parentEmail || undefined,
					parentPhone: parentPhone || undefined,
				},
				athleteId ? getParentVerificationToken() : undefined,
			);
			clearPersistedState();
			setStep("success");
		} catch (err) {
			setSubmitError(err instanceof Error ? err.message : t("ferias.stepSummary.submitError"));
		} finally {
			setSubmitting(false);
		}
	}

	return (
		<div>
			<FormPageHeader title={t("ferias.pageTitle")} subtitle={t("ferias.pageSubtitle")} />

			<div className="container max-w-2xl py-10">
				{isProgramStep(step) && (
					<Stepper
						steps={programSteps({
							existingAthlete: isAdccaAthlete,
							editionLabel: t("components.programSteps.days"),
							withEditionCards: true,
						})}
						current={step}
						label={t("ferias.stepperLabel")}
					/>
				)}
				{step === "editionCards" && (
					<EditionCardsStep editions={allEditions} onSelect={handleEditionCardSelect} />
				)}

				{step === "childType" && (
					<StepChildType
						onSelectExisting={() => handleChildTypeSelect(true)}
						onSelectNew={() => handleChildTypeSelect(false)}
						onBack={() => setStep("editionCards")}
					/>
				)}

				{step === "athleteSearch" && (
					<VerifiedAthleteStep onSelect={handleAthleteFound} onBack={() => setStep("childType")} />
				)}

				{step === "childInfo" && (
					<StepChildInfo
						childName={childName}
						setChildName={setChildName}
						childBirthDate={childBirthDate}
						setChildBirthDate={setChildBirthDate}
						onBack={() => setStep("childType")}
						onNext={() => setStep("parent")}
					/>
				)}

				{step === "parent" && (
					<StepParentInfo
						name={parentName}
						setName={setParentName}
						email={parentEmail}
						setEmail={setParentEmail}
						phone={parentPhone}
						setPhone={setParentPhone}
						onBack={() => setStep("childInfo")}
						onNext={() => setStep("edition")}
					/>
				)}

				{step === "edition" && (
					<StepDaySelect
						editions={openEditions}
						isAdccaAthlete={isAdccaAthlete}
						selectedEditionId={selectedEditionId}
						setSelectedEditionId={setSelectedEditionId}
						selectedDays={selectedDays}
						setSelectedDays={setSelectedDays}
						onBack={() => setStep(isAdccaAthlete ? "athleteSearch" : "parent")}
						onNext={() => setStep("summary")}
					/>
				)}

				{step === "summary" && (
					<StepFeriasSummary
						childName={childName}
						childBirthDate={childBirthDate}
						isAdccaAthlete={isAdccaAthlete}
						parentName={parentName}
						parentEmail={parentEmail}
						edition={openEditions.find((e) => e.id === selectedEditionId) ?? null}
						selectedDays={selectedDays}
						observations={observations}
						setObservations={setObservations}
						submitting={submitting}
						submitError={submitError}
						onBack={() => setStep("edition")}
						onSubmit={handleSubmit}
					/>
				)}

				{step === "success" && (
					<EnrollmentSuccess
						title={t("ferias.stepSummary.successTitle")}
						subtitle={t("ferias.stepSummary.successMessage")}
						onConclude={() => navigate("/")}
					/>
				)}
			</div>
		</div>
	);
}

// --- Edition Cards Step ---

interface EditionCardsStepProps {
	editions: FeriasDesportivasEdition[];
	onSelect: (edition: FeriasDesportivasEdition) => void;
}

function EditionCardsStep({ editions, onSelect }: Readonly<EditionCardsStepProps>) {
	// Group editions by type. Show one card per type.
	const editionsByType = useMemo(() => {
		const map: Partial<Record<FeriasDesportivasType, FeriasDesportivasEdition>> = {};
		for (const edition of editions) {
			map[edition.type as FeriasDesportivasType] = edition;
		}
		return map;
	}, [editions]);

	const hasAnyEdition = editions.length > 0;

	const typeEmojis: Record<FeriasDesportivasType, string> = {
		SEPTEMBER: "🍂",
		CHRISTMAS: "🎄",
		EASTER: "🐣",
		SUMMER: "☀️",
	};

	return (
		<div className="space-y-5">
			<h2 className="font-heading text-2xl font-semibold text-gray-800">
				{t("ferias.editionCards.title")}
			</h2>
			<p className="text-sm text-text-light">{t("ferias.editionCards.subtitle")}</p>

			{!hasAnyEdition && (
				<ProgramEnrollment
					open={false}
					bare
					enrollTo="/inscricoes/ferias-desportivas"
					closedTitle={t("pages.feriasDesportivas.ctaClosedTitle")}
					closedDescription={t("pages.feriasDesportivas.ctaClosedDescription")}
					whatsAppMessage={t("pages.feriasDesportivas.whatsAppMessage")}
				/>
			)}

			<div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
				{FERIAS_TYPES.map((type) => {
					const edition = editionsByType[type];
					const isOpen = edition?.isOpen ?? false;

					return (
						<button
							key={type}
							type="button"
							disabled={!isOpen}
							onClick={() => edition && isOpen && onSelect(edition)}
							className={`rounded-xl border-2 p-6 text-left transition ${
								isOpen
									? "border-primary bg-white cursor-pointer hover:bg-primary/5"
									: "border-border bg-gray-50 cursor-not-allowed opacity-60"
							}`}
						>
							<div className="text-2xl">{typeEmojis[type]}</div>
							<h3
								className={`mt-2 font-heading text-lg font-semibold ${isOpen ? "text-primary" : "text-gray-400"}`}
							>
								{FERIAS_TYPE_LABELS[type]}
							</h3>
							{edition ? (
								<>
									<p className="mt-1 text-xs text-text-light">
										{edition.startDate} — {edition.endDate}
									</p>
									{isOpen ? (
										<>
											<Badge variant="green" className="mt-2 rounded-full px-2">
												{t("ferias.editionCards.open")}
											</Badge>
											{edition.maxCapacity != null && (
												<p className="mt-1 text-xs text-text-light">
													{t("ferias.editionCards.spots", {
														count: String(spotsLeft(edition.maxCapacity, edition.enrollmentCount)),
													})}
												</p>
											)}
										</>
									) : (
										<Badge variant="red" className="mt-2 rounded-full px-2">
											{t("ferias.editionCards.closed")}
										</Badge>
									)}
								</>
							) : (
								<p className="mt-1 text-xs text-text-light">{t("ferias.editionCards.closed")}</p>
							)}
						</button>
					);
				})}
			</div>
		</div>
	);
}
