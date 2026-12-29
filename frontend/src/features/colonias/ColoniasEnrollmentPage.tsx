import { useCallback, useMemo, useState } from "react";
import { useNavigate } from "react-router";
import type { AthleteSearchResult } from "@/api/client";
import { fetchOpenColoniasEditions, submitColoniasEnrollment } from "@/api/colonias";
import { getParentVerificationToken } from "@/api/parentVerification";
import { EnrollmentSuccess, FormPageHeader, Stepper } from "@/components/form";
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
import { errorMessage } from "@/utils/errorMessage";
import { StepChildInfo } from "./steps/StepChildInfo";
import { StepChildType } from "./steps/StepChildType";
import { StepColoniasSummary } from "./steps/StepColoniasSummary";
import { StepEditionSelect } from "./steps/StepEditionSelect";
import { StepParentInfo } from "./steps/StepParentInfo";

type Step =
	| "childType"
	| "athleteSearch"
	| "childInfo"
	| "parent"
	| "edition"
	| "summary"
	| "success";

interface ColoniasFormState {
	step: Step;
	isAdccaAthlete: boolean;
	athleteId: string | null;
	childName: string;
	childBirthDate: string;
	schoolYear: string;
	parentName: string;
	parentEmail: string;
	parentPhone: string;
	selectedEditionId: string | null;
	observations: string;
}

export function ColoniasEnrollmentPage() {
	usePageMeta({ title: t("colonias.pageTitle"), description: t("colonias.pageSubtitle") });
	const navigate = useNavigate();
	const [step, setStep] = useState<Step>("childType");
	const [isAdccaAthlete, setIsAdccaAthlete] = useState(false);
	const [athleteId, setAthleteId] = useState<string | null>(null);

	const goBack = useStepHistory({
		step,
		setStep,
		initialStep: "childType",
		exitSteps: ["success"],
	});

	// Child data
	const [childName, setChildName] = useState("");
	const [childBirthDate, setChildBirthDate] = useState("");
	const [schoolYear, setSchoolYear] = useState("");

	// Parent data
	const [parentName, setParentName] = useState("");
	const [parentEmail, setParentEmail] = useState("");
	const [parentPhone, setParentPhone] = useState("");

	// Edition
	const editionsState = useAsync(fetchOpenColoniasEditions, []);
	const editions = editionsState.data ?? [];
	const [selectedEditionId, setSelectedEditionId] = useState<string | null>(null);
	const [observations, setObservations] = useState("");

	// Submission
	const [submitting, setSubmitting] = useState(false);
	const [submitError, setSubmitError] = useState<string | null>(null);

	// Persistence
	const formState: ColoniasFormState = useMemo(
		() => ({
			step,
			isAdccaAthlete,
			athleteId,
			childName,
			childBirthDate,
			schoolYear,
			parentName,
			parentEmail,
			parentPhone,
			selectedEditionId,
			observations,
		}),
		[
			step,
			isAdccaAthlete,
			athleteId,
			childName,
			childBirthDate,
			schoolYear,
			parentName,
			parentEmail,
			parentPhone,
			selectedEditionId,
			observations,
		],
	);

	const restoreState = useCallback((data: ColoniasFormState) => {
		if (data.step && data.step !== "success") setStep(data.step);
		setIsAdccaAthlete(data.isAdccaAthlete ?? false);
		setAthleteId(data.athleteId ?? null);
		setChildName(data.childName ?? "");
		setChildBirthDate(data.childBirthDate ?? "");
		setSchoolYear(data.schoolYear ?? "");
		setParentName(data.parentName ?? "");
		setParentEmail(data.parentEmail ?? "");
		setParentPhone(data.parentPhone ?? "");
		setSelectedEditionId(data.selectedEditionId ?? null);
		setObservations(data.observations ?? "");
	}, []);

	const { clearPersistedState } = useFormPersistence<ColoniasFormState>(
		"enrollment:colonias",
		formState,
		restoreState,
		{ enabled: step !== "childType" },
	);

	// The edition was full: the family is told the child waits, not that the place is theirs.
	const [waitlisted, setWaitlisted] = useState(false);

	async function handleSubmit() {
		if (!selectedEditionId) return;
		setSubmitting(true);
		setSubmitError(null);
		try {
			// An existing athlete is enrolled by its verified parent; a new child carries the
			// parent's details, whose email the token verifies.
			const result = await submitColoniasEnrollment(
				{
					editionId: selectedEditionId,
					childName,
					childBirthDate,
					schoolYear: schoolYear || undefined,
					observations: observations || undefined,
					...(athleteId
						? { athleteId }
						: { parentName, parentEmail, parentPhone: parentPhone || undefined }),
				},
				getParentVerificationToken(),
			);
			clearPersistedState();
			setWaitlisted(result.waitlisted === true);
			setStep("success");
		} catch (err) {
			setSubmitError(errorMessage(err, t("colonias.stepSummary.submitError")));
		} finally {
			setSubmitting(false);
		}
	}

	function handleAthleteFound(athlete: AthleteSearchResult) {
		setAthleteId(athlete.id);
		setChildName(athlete.name);
		setChildBirthDate(athlete.birthDate);
		setStep("edition");
	}

	// A new child's parent confirms the form's email with a code right before sending; an existing
	// athlete was picked after that verification already.
	const verified = useVerifiedSubmit(athleteId ? null : parentEmail, handleSubmit);

	return (
		<div>
			<FormPageHeader title={t("colonias.pageTitle")} subtitle={t("colonias.pageSubtitle")} />

			<div className="container max-w-2xl py-10">
				{editionsState.status !== "ready" && (
					<EditionsLoadState status={editionsState.status} onRetry={editionsState.reload} />
				)}
				{editionsState.status === "ready" && editions.length === 0 && (
					<ProgramEnrollment
						open={false}
						bare
						enrollTo="/inscricoes/colonias"
						backTo="/inscricoes"
						closedTitle={t("pages.colonias.ctaClosedTitle")}
						closedDescription={t("pages.colonias.ctaClosedDescription")}
						whatsAppMessage={t("pages.colonias.whatsAppMessage")}
					/>
				)}
				{editions.length > 0 && (
					<>
						{isProgramStep(step) && (
							<Stepper
								steps={programSteps({
									existingAthlete: isAdccaAthlete,
									editionLabel: t("components.programSteps.week"),
								})}
								current={step}
								label={t("colonias.stepperLabel")}
							/>
						)}
						{step === "childType" && (
							<StepChildType
								onBack={() => navigate("/inscricoes")}
								onSelectExisting={() => {
									setIsAdccaAthlete(true);
									setStep("athleteSearch");
								}}
								onSelectNew={() => {
									setIsAdccaAthlete(false);
									setAthleteId(null);
									setStep("childInfo");
								}}
							/>
						)}

						{step === "athleteSearch" && (
							<VerifiedAthleteStep
								onSelect={handleAthleteFound}
								onBack={() => goBack("childType")}
							/>
						)}

						{step === "childInfo" && (
							<StepChildInfo
								childName={childName}
								setChildName={setChildName}
								childBirthDate={childBirthDate}
								setChildBirthDate={setChildBirthDate}
								schoolYear={schoolYear}
								setSchoolYear={setSchoolYear}
								onBack={() => goBack("childType")}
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
								onBack={() => goBack("childInfo")}
								onNext={() => setStep("edition")}
							/>
						)}

						{step === "edition" && (
							<StepEditionSelect
								editions={editions}
								selectedEditionId={selectedEditionId}
								setSelectedEditionId={setSelectedEditionId}
								onBack={() => goBack(isAdccaAthlete ? "athleteSearch" : "parent")}
								onNext={() => setStep("summary")}
							/>
						)}

						{step === "summary" && (
							<StepColoniasSummary
								childName={childName}
								childBirthDate={childBirthDate}
								schoolYear={schoolYear}
								parentName={parentName}
								parentEmail={parentEmail}
								edition={editions.find((e) => e.id === selectedEditionId) ?? null}
								observations={observations}
								setObservations={setObservations}
								submitting={submitting}
								submitError={submitError}
								onBack={() => goBack("edition")}
								onSubmit={verified.requestSubmit}
							/>
						)}
						<VerifyEmailDialog {...verified.dialog} />

						{step === "success" && (
							<EnrollmentSuccess {...successCopy(waitlisted)} onConclude={() => navigate("/")} />
						)}
					</>
				)}
			</div>
		</div>
	);
}

/** What the family is told once the form is sent: a place, or a place on the waiting list. */
export function successCopy(waitlisted: boolean): { title: string; subtitle: string } {
	return waitlisted
		? {
				title: t("colonias.stepSummary.waitlistedTitle"),
				subtitle: t("colonias.stepSummary.waitlistedMessage"),
			}
		: {
				title: t("colonias.stepSummary.successTitle"),
				subtitle: t("colonias.stepSummary.successMessage"),
			};
}
