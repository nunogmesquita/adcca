import { useCallback, useEffect, useMemo, useState } from "react";
import { useNavigate } from "react-router-dom";
import type { AthleteSearchResult } from "@/api/client";
import {
	type ColoniaEdition,
	fetchOpenColoniaEditions,
	submitColoniaEnrollment,
} from "@/api/colonias";
import { AthleteSearchStep } from "@/components/form";
import { useFormPersistence } from "@/hooks/useFormPersistence";
import { t } from "@/i18n";
import { StepChildInfo } from "./steps/StepChildInfo";
import { StepChildType } from "./steps/StepChildType";
import { StepColoniaSummary } from "./steps/StepColoniaSummary";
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
	const navigate = useNavigate();
	const [step, setStep] = useState<Step>("childType");
	const [isAdccaAthlete, setIsAdccaAthlete] = useState(false);

	// Child data
	const [childName, setChildName] = useState("");
	const [childBirthDate, setChildBirthDate] = useState("");
	const [schoolYear, setSchoolYear] = useState("");

	// Parent data
	const [parentName, setParentName] = useState("");
	const [parentEmail, setParentEmail] = useState("");
	const [parentPhone, setParentPhone] = useState("");

	// Edition
	const [editions, setEditions] = useState<ColoniaEdition[]>([]);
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
	);

	useEffect(() => {
		fetchOpenColoniaEditions()
			.then(setEditions)
			.catch(() => setEditions([]));
	}, []);

	async function handleSubmit() {
		if (!selectedEditionId) return;
		setSubmitting(true);
		setSubmitError(null);
		try {
			await submitColoniaEnrollment({
				editionId: selectedEditionId,
				parentId: "",
				childName,
				childBirthDate,
				schoolYear: schoolYear || undefined,
				observations: observations || undefined,
			});
			clearPersistedState();
			setStep("success");
		} catch (err) {
			setSubmitError(err instanceof Error ? err.message : t("colonias.stepSummary.submitError"));
		} finally {
			setSubmitting(false);
		}
	}

	function handleAthleteFound(athlete: AthleteSearchResult) {
		setChildName(athlete.name);
		setChildBirthDate(athlete.birthDate);
		setStep("edition");
	}

	return (
		<div>
			<section className="bg-primary py-10 text-center">
				<div className="container">
					<h1 className="font-display text-5xl font-semibold text-white">
						{t("colonias.pageTitle")}
					</h1>
					<p className="mt-1 text-sm text-white/85">{t("colonias.pageSubtitle")}</p>
				</div>
			</section>

			<div className="container max-w-2xl py-10">
				{step === "childType" && (
					<StepChildType
						onSelectExisting={() => {
							setIsAdccaAthlete(true);
							setStep("athleteSearch");
						}}
						onSelectNew={() => {
							setIsAdccaAthlete(false);
							setStep("childInfo");
						}}
						onBack={() => navigate("/inscricoes")}
					/>
				)}

				{step === "athleteSearch" && (
					<AthleteSearchStep onSelect={handleAthleteFound} onBack={() => setStep("childType")} />
				)}

				{step === "childInfo" && (
					<StepChildInfo
						childName={childName}
						setChildName={setChildName}
						childBirthDate={childBirthDate}
						setChildBirthDate={setChildBirthDate}
						schoolYear={schoolYear}
						setSchoolYear={setSchoolYear}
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
					<StepEditionSelect
						editions={editions}
						selectedEditionId={selectedEditionId}
						setSelectedEditionId={setSelectedEditionId}
						onBack={() => setStep(isAdccaAthlete ? "athleteSearch" : "parent")}
						onNext={() => setStep("summary")}
					/>
				)}

				{step === "summary" && (
					<StepColoniaSummary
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
						onBack={() => setStep("edition")}
						onSubmit={handleSubmit}
					/>
				)}

				{step === "success" && (
					<div className="text-center py-12 space-y-4">
						<div className="text-4xl">✅</div>
						<h2 className="font-heading text-2xl font-semibold text-gray-800">
							{t("colonias.stepSummary.successTitle")}
						</h2>
						<p className="text-sm text-text-light">{t("colonias.stepSummary.successMessage")}</p>
					</div>
				)}
			</div>
		</div>
	);
}
