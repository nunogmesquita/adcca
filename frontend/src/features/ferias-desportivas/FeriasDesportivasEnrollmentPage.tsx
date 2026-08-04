import { useCallback, useEffect, useMemo, useState } from "react";
import { useNavigate } from "react-router-dom";
import type { AthleteSearchResult } from "@/api/client";
import {
	type FeriasDesportivasEdition,
	fetchOpenFeriasDesportivasEditions,
	submitFeriasDesportivasEnrollment,
	type TierSelection,
} from "@/api/feriasDesportivas";
import { AthleteSearchStep } from "@/components/form";
import { useFormPersistence } from "@/hooks/useFormPersistence";
import { t } from "@/i18n";
import { StepChildInfo } from "./steps/StepChildInfo";
import { StepChildType } from "./steps/StepChildType";
import { StepEditionSelect } from "./steps/StepEditionSelect";
import { StepFeriasSummary } from "./steps/StepFeriasSummary";
import { StepParentInfo } from "./steps/StepParentInfo";

type Step =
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
	childName: string;
	childBirthDate: string;
	parentName: string;
	parentEmail: string;
	parentPhone: string;
	selectedEditionId: string | null;
	tierSelections: TierSelection[];
	observations: string;
}

export function FeriasDesportivasEnrollmentPage() {
	const navigate = useNavigate();
	const [step, setStep] = useState<Step>("childType");
	const [isAdccaAthlete, setIsAdccaAthlete] = useState(false);

	// Child data
	const [childName, setChildName] = useState("");
	const [childBirthDate, setChildBirthDate] = useState("");

	// Parent data
	const [parentName, setParentName] = useState("");
	const [parentEmail, setParentEmail] = useState("");
	const [parentPhone, setParentPhone] = useState("");

	// Edition + tiers
	const [editions, setEditions] = useState<FeriasDesportivasEdition[]>([]);
	const [selectedEditionId, setSelectedEditionId] = useState<string | null>(null);
	const [tierSelections, setTierSelections] = useState<TierSelection[]>([]);
	const [observations, setObservations] = useState("");

	// Submission
	const [submitting, setSubmitting] = useState(false);
	const [submitError, setSubmitError] = useState<string | null>(null);

	// Persistence
	const formState: FeriasFormState = useMemo(
		() => ({
			step,
			isAdccaAthlete,
			childName,
			childBirthDate,
			parentName,
			parentEmail,
			parentPhone,
			selectedEditionId,
			tierSelections,
			observations,
		}),
		[
			step,
			isAdccaAthlete,
			childName,
			childBirthDate,
			parentName,
			parentEmail,
			parentPhone,
			selectedEditionId,
			tierSelections,
			observations,
		],
	);

	const restoreState = useCallback((data: FeriasFormState) => {
		if (data.step && data.step !== "success") setStep(data.step);
		setIsAdccaAthlete(data.isAdccaAthlete ?? false);
		setChildName(data.childName ?? "");
		setChildBirthDate(data.childBirthDate ?? "");
		setParentName(data.parentName ?? "");
		setParentEmail(data.parentEmail ?? "");
		setParentPhone(data.parentPhone ?? "");
		setSelectedEditionId(data.selectedEditionId ?? null);
		setTierSelections(data.tierSelections ?? []);
		setObservations(data.observations ?? "");
	}, []);

	const { clearPersistedState } = useFormPersistence<FeriasFormState>(
		"enrollment:ferias",
		formState,
		restoreState,
	);

	useEffect(() => {
		fetchOpenFeriasDesportivasEditions()
			.then(setEditions)
			.catch(() => setEditions([]));
	}, []);

	function handleChildTypeSelect(isExisting: boolean) {
		setIsAdccaAthlete(isExisting);
		setStep(isExisting ? "athleteSearch" : "childInfo");
	}

	function handleAthleteFound(athlete: AthleteSearchResult) {
		setChildName(athlete.name);
		setChildBirthDate(athlete.birthDate);
		setStep("edition");
	}

	async function handleSubmit() {
		if (!selectedEditionId) return;
		setSubmitting(true);
		setSubmitError(null);
		try {
			await submitFeriasDesportivasEnrollment({
				editionId: selectedEditionId,
				parentId: "",
				childName,
				childBirthDate,
				isAdccaAthlete,
				selectedTiers: tierSelections.filter((ts) => ts.quantity > 0),
				observations: observations || undefined,
			});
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
			<section className="bg-primary py-10 text-center">
				<div className="container">
					<h1 className="font-display text-5xl font-semibold text-white">
						{t("ferias.pageTitle")}
					</h1>
					<p className="mt-1 text-sm text-white/85">{t("ferias.pageSubtitle")}</p>
				</div>
			</section>

			<div className="container max-w-2xl py-10">
				{step === "childType" && (
					<StepChildType
						onSelectExisting={() => handleChildTypeSelect(true)}
						onSelectNew={() => handleChildTypeSelect(false)}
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
						isAdccaAthlete={isAdccaAthlete}
						selectedEditionId={selectedEditionId}
						setSelectedEditionId={setSelectedEditionId}
						tierSelections={tierSelections}
						setTierSelections={setTierSelections}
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
						edition={editions.find((e) => e.id === selectedEditionId) ?? null}
						tierSelections={tierSelections}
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
							{t("ferias.stepSummary.successTitle")}
						</h2>
						<p className="text-sm text-text-light">{t("ferias.stepSummary.successMessage")}</p>
					</div>
				)}
			</div>
		</div>
	);
}
