import { useCallback, useMemo, useState } from "react";
import { useNavigate } from "react-router";
import type { AthleteSearchResult } from "@/api/client";
import type { PublicEditionEnrollmentResponse } from "@/api/colonias";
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
import { EnrollmentSuccess, FormPageHeader, FormStep, Stepper } from "@/components/form";
import { BackButton, Icon } from "@/components/ui";
import { FERIAS_TYPE_ICONS } from "@/features/programs/feriasTypeIcons";
import { ProgramEnrollment } from "@/features/programs/ProgramEnrollment";
import { EditionsLoadState } from "@/features/shared/components/EditionsLoadState";
import { VerifyEmailDialog } from "@/features/shared/components/VerifyEmailDialog";
import { isProgramStep, programSteps } from "@/features/shared/programSteps";
import { VerifiedAthleteStep } from "@/features/shared/steps/VerifiedAthleteStep";
import { useAsync } from "@/hooks/useAsync";
import { useFormPersistence } from "@/hooks/useFormPersistence";
import { usePageMeta } from "@/hooks/usePageMeta";
import { useStepHistory } from "@/hooks/useStepHistory";
import { useVerifiedSubmit } from "@/hooks/useVerifiedSubmit";
import { t } from "@/i18n";
import { formatDate } from "@/utils/dateUtils";
import { errorMessage } from "@/utils/errorMessage";
import { FeriasPosterStrip } from "./components/FeriasPosterStrip";
import { isFeriasAge } from "./feriasAge";
import { featuredEdition } from "./posterContent";
import type { FeriasSiblingDraft } from "./siblingDrafts";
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

/** Every edition for the cards, and the open ones for the day selection. */
async function loadEditions() {
	const [all, open] = await Promise.all([
		fetchAllFeriasDesportivasEditions(),
		fetchOpenFeriasDesportivasEditions(),
	]);
	return { all, open };
}

interface FeriasFormState {
	step: Step;
	isAdccaAthlete: boolean;
	athleteId: string | null;
	childName: string;
	childBirthDate: string;
	childNif: string;
	parentName: string;
	parentEmail: string;
	parentPhone: string;
	selectedEditionId: string | null;
	selectedDays: string[];
	observations: string;
	siblingDiscount?: boolean;
	educatorChild?: boolean | null;
	siblings?: FeriasSiblingDraft[];
}

export function FeriasDesportivasEnrollmentPage() {
	usePageMeta({ title: t("ferias.pageTitle"), description: t("ferias.pageSubtitle") });
	const navigate = useNavigate();
	const [step, setStep] = useState<Step>("editionCards");
	const [isAdccaAthlete, setIsAdccaAthlete] = useState(false);

	const goBack = useStepHistory({
		step,
		setStep,
		initialStep: "editionCards",
		exitSteps: ["success"],
	});

	// Child data
	const [childName, setChildName] = useState("");
	const [childBirthDate, setChildBirthDate] = useState("");
	const [childNif, setChildNif] = useState("");
	const [athleteId, setAthleteId] = useState<string | null>(null);
	// An athlete's educator answer is on their record: the server prices with it.
	const [athleteEducatorChild, setAthleteEducatorChild] = useState(false);
	const [athleteAgeError, setAthleteAgeError] = useState<string | null>(null);

	// Parent data
	const [parentName, setParentName] = useState("");
	const [parentEmail, setParentEmail] = useState("");
	const [parentPhone, setParentPhone] = useState("");

	// Edition + days
	const editionsState = useAsync(loadEditions, []);
	const allEditions = editionsState.data?.all ?? [];
	const openEditions = editionsState.data?.open ?? [];
	const hasOpenEdition = allEditions.some((e) => e.isOpen);
	const [selectedEditionId, setSelectedEditionId] = useState<string | null>(null);
	const [selectedDays, setSelectedDays] = useState<string[]>([]);
	const [observations, setObservations] = useState("");
	const [siblingDiscount, setSiblingDiscount] = useState(false);
	const [educatorChild, setEducatorChild] = useState<boolean | null>(null);
	const [siblings, setSiblings] = useState<FeriasSiblingDraft[]>([]);
	// Not kept in the saved draft: the guardian declares again each time.
	const [healthFit, setHealthFit] = useState(false);
	const [healthNoContraindication, setHealthNoContraindication] = useState(false);

	// Submission
	const [submitting, setSubmitting] = useState(false);
	const [submitError, setSubmitError] = useState<string | null>(null);
	const [result, setResult] = useState<PublicEditionEnrollmentResponse | null>(null);

	// Persistence
	const formState: FeriasFormState = useMemo(
		() => ({
			step,
			isAdccaAthlete,
			athleteId,
			childName,
			childBirthDate,
			childNif,
			parentName,
			parentEmail,
			parentPhone,
			selectedEditionId,
			selectedDays,
			observations,
			siblingDiscount,
			educatorChild,
			siblings,
		}),
		[
			step,
			isAdccaAthlete,
			athleteId,
			childName,
			childBirthDate,
			childNif,
			parentName,
			parentEmail,
			parentPhone,
			selectedEditionId,
			selectedDays,
			observations,
			siblingDiscount,
			educatorChild,
			siblings,
		],
	);

	const restoreState = useCallback((data: FeriasFormState) => {
		if (data.step && data.step !== "success") setStep(data.step);
		setIsAdccaAthlete(data.isAdccaAthlete ?? false);
		setAthleteId(data.athleteId ?? null);
		setChildName(data.childName ?? "");
		setChildBirthDate(data.childBirthDate ?? "");
		setChildNif(data.childNif ?? "");
		setParentName(data.parentName ?? "");
		setParentEmail(data.parentEmail ?? "");
		setParentPhone(data.parentPhone ?? "");
		setSelectedEditionId(data.selectedEditionId ?? null);
		setSelectedDays(data.selectedDays ?? []);
		setObservations(data.observations ?? "");
		setSiblingDiscount(data.siblingDiscount ?? false);
		setEducatorChild(data.educatorChild ?? null);
		setSiblings(data.siblings ?? []);
	}, []);

	const { clearPersistedState } = useFormPersistence<FeriasFormState>(
		"enrollment:ferias",
		formState,
		restoreState,
		{ enabled: step !== "editionCards" },
	);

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

	const editionStartDate = allEditions.find((e) => e.id === selectedEditionId)?.startDate;

	function handleAthleteFound(athlete: AthleteSearchResult) {
		// Told here rather than on submit: the backend refuses a child outside the camp's ages.
		if (editionStartDate && !isFeriasAge(athlete.birthDate, editionStartDate)) {
			setAthleteAgeError(t("ferias.stepChildInfo.ageOutOfRange"));
			return;
		}
		setAthleteAgeError(null);
		setAthleteId(athlete.id);
		setAthleteEducatorChild(athlete.isEducatorChild === true);
		setChildName(athlete.name);
		setChildBirthDate(athlete.birthDate);
		setStep("edition");
	}

	async function handleSubmit() {
		if (!selectedEditionId) return;
		setSubmitting(true);
		setSubmitError(null);
		try {
			const response = await submitFeriasDesportivasEnrollment(
				{
					editionId: selectedEditionId,
					childName,
					childBirthDate,
					// An existing athlete's NIF comes from their record.
					childNif: athleteId ? undefined : childNif,
					selectedDays,
					healthDeclaration: healthFit && healthNoContraindication,
					observations: observations || undefined,
					siblingDiscount,
					// An athlete's answer is on their record.
					educatorChild: athleteId ? undefined : educatorChild,
					siblings: siblings.map((s) => ({
						childName: s.childName.trim(),
						childBirthDate: s.childBirthDate,
						childNif: s.childNif,
						educatorChild: s.educatorChild,
						selectedDays: s.selectedDays,
					})),
					athleteId: athleteId || undefined,
					parentName: parentName || undefined,
					parentEmail: parentEmail || undefined,
					parentPhone: parentPhone || undefined,
				},
				getParentVerificationToken(),
			);
			setResult(response);
			clearPersistedState();
			setStep("success");
		} catch (err) {
			setSubmitError(errorMessage(err, t("ferias.stepSummary.submitError")));
		} finally {
			setSubmitting(false);
		}
	}

	// A new child's parent confirms the form's email with a code right before sending; an existing
	// athlete was picked after that verification already.
	const verified = useVerifiedSubmit(athleteId ? null : parentEmail, handleSubmit);

	return (
		<div>
			<FormPageHeader title={t("ferias.pageTitle")} subtitle={t("ferias.pageSubtitle")} />

			<div className="container max-w-2xl py-10">
				{editionsState.status !== "ready" ? (
					<EditionsLoadState status={editionsState.status} onRetry={editionsState.reload} />
				) : (
					<>
						{isProgramStep(step) && hasOpenEdition && (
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
								onBack={() => goBack("editionCards")}
							/>
						)}

						{step === "athleteSearch" && (
							<VerifiedAthleteStep
								onSelect={handleAthleteFound}
								onBack={() => {
									setAthleteAgeError(null);
									goBack("childType");
								}}
								error={athleteAgeError}
							/>
						)}

						{step === "childInfo" && (
							<StepChildInfo
								childName={childName}
								setChildName={setChildName}
								childBirthDate={childBirthDate}
								setChildBirthDate={setChildBirthDate}
								childNif={childNif}
								setChildNif={setChildNif}
								onBack={() => goBack("childType")}
								onNext={() => setStep("parent")}
								editionStartDate={editionStartDate}
								onUseAthlete={() => handleChildTypeSelect(true)}
								educatorDiscountPercent={
									allEditions.find((e) => e.id === selectedEditionId)?.educatorDiscountPercent ??
									null
								}
								educatorChild={educatorChild}
								setEducatorChild={setEducatorChild}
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
								onBack={() => goBack("childInfo")}
								onNext={() => setStep("edition")}
							/>
						)}

						{step === "edition" && (
							<StepDaySelect
								// The edition was chosen on the first step, where the child's age was checked for it.
								editions={openEditions.filter((e) => e.id === selectedEditionId)}
								isAdccaAthlete={isAdccaAthlete}
								selectedEditionId={selectedEditionId}
								setSelectedEditionId={setSelectedEditionId}
								selectedDays={selectedDays}
								setSelectedDays={setSelectedDays}
								onBack={() => goBack(isAdccaAthlete ? "athleteSearch" : "parent")}
								onNext={() => setStep("summary")}
							/>
						)}

						{step === "summary" && (
							<StepFeriasSummary
								childName={childName}
								childBirthDate={childBirthDate}
								childNif={athleteId ? "" : childNif}
								isAdccaAthlete={isAdccaAthlete}
								parentName={parentName}
								parentEmail={parentEmail}
								edition={openEditions.find((e) => e.id === selectedEditionId) ?? null}
								selectedDays={selectedDays}
								observations={observations}
								setObservations={setObservations}
								healthFit={healthFit}
								setHealthFit={setHealthFit}
								healthNoContraindication={healthNoContraindication}
								setHealthNoContraindication={setHealthNoContraindication}
								siblingDiscount={siblingDiscount}
								setSiblingDiscount={setSiblingDiscount}
								educatorChild={athleteId ? athleteEducatorChild : educatorChild === true}
								siblings={siblings}
								setSiblings={setSiblings}
								submitting={submitting}
								submitError={submitError}
								onBack={() => goBack("edition")}
								onSubmit={verified.requestSubmit}
							/>
						)}
						<VerifyEmailDialog {...verified.dialog} />

						{step === "success" && (
							<EnrollmentSuccess
								title={t("ferias.stepSummary.successTitle")}
								subtitle={successMessage(
									result,
									openEditions.find((e) => e.id === selectedEditionId)?.startDate,
								)}
								onConclude={() => navigate("/")}
							/>
						)}
					</>
				)}
			</div>
		</div>
	);
}

/** What the family needs to know after sending the form: confirmed or waiting, and how they pay. */
export function successMessage(
	result: PublicEditionEnrollmentResponse | null,
	firstDay: string | undefined,
): string {
	if (!result) return t("ferias.stepSummary.successMessage");
	if (result.waitlisted) return t("ferias.stepSummary.successWaitlisted");
	const parts = [
		result.merged ? t("ferias.stepSummary.successMerged") : null,
		result.amount > 0
			? t("ferias.stepSummary.successPayment", { date: firstDay ? formatDate(firstDay) : "" })
			: t("ferias.stepSummary.successNothingToPay"),
		(result.waitlistedDays?.length ?? 0) > 0
			? t("ferias.stepSummary.successSomeWaitlisted", {
					count: String(result.waitlistedDays?.length),
				})
			: null,
	];
	return parts.filter(Boolean).join(" ");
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

	const closedBanner = (
		<ProgramEnrollment
			open={false}
			bare
			enrollTo="/inscricoes/ferias-desportivas"
			backTo="/inscricoes"
			closedTitle={t("pages.feriasDesportivas.ctaClosedTitle")}
			closedDescription={t("pages.feriasDesportivas.ctaClosedDescription")}
			whatsAppMessage={t("pages.feriasDesportivas.whatsAppMessage")}
		/>
	);

	if (editions.length === 0) return closedBanner;

	const hasOpenEdition = editions.some((e) => e.isOpen);
	const featuredPoster = featuredEdition(editions);

	return (
		<FormStep
			title={hasOpenEdition ? t("ferias.editionCards.title") : t("ferias.editionCards.closedTitle")}
			subtitle={hasOpenEdition ? t("ferias.editionCards.subtitle") : undefined}
		>
			{!hasOpenEdition && closedBanner}
			{featuredPoster && <FeriasPosterStrip edition={featuredPoster} />}
			<ul className="grid grid-cols-1 gap-4 sm:grid-cols-2">
				{FERIAS_TYPES.map((type) => {
					const edition = editionsByType[type];
					const isOpen = edition?.isOpen ?? false;
					return (
						<li key={type}>
							<button
								type="button"
								disabled={!isOpen}
								onClick={() => edition && isOpen && onSelect(edition)}
								className={`flex h-full w-full gap-4 border-2 p-5 text-start transition focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary ${
									isOpen
										? "cursor-pointer border-outline bg-surface hover:border-primary"
										: "cursor-not-allowed border-outline bg-surface-dim opacity-70"
								}`}
							>
								<span
									className={`flex h-11 w-11 shrink-0 items-center justify-center ${isOpen ? "bg-primary/10 text-primary" : "bg-outline/40 text-text-muted"}`}
									aria-hidden="true"
								>
									<Icon name={FERIAS_TYPE_ICONS[type]} size={24} />
								</span>
								<span className="flex flex-col gap-1">
									<span className="text-headline-sm text-on-surface">
										{FERIAS_TYPE_LABELS[type]}
									</span>
									{edition && (
										<span className="text-body-sm text-text-muted">
											{formatDate(edition.startDate)} – {formatDate(edition.endDate)}
										</span>
									)}
									<span
										className={`text-label ${isOpen ? "text-status-success-text" : "text-text-muted"}`}
									>
										{isOpen ? t("ferias.editionCards.open") : t("ferias.editionCards.closed")}
									</span>
									{isOpen && edition?.observations && (
										<span className="text-body-sm text-prose mt-1 block whitespace-pre-line text-on-surface-variant">
											{edition.observations}
										</span>
									)}
								</span>
							</button>
						</li>
					);
				})}
			</ul>
			{hasOpenEdition && <BackButton to="/inscricoes" />}
		</FormStep>
	);
}
