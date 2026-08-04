import { useCallback, useEffect, useMemo, useState } from "react";
import { useNavigate } from "react-router-dom";
import type { AthleteSearchResult } from "@/api/client";
import {
	FERIAS_TYPE_LABELS,
	FERIAS_TYPES,
	type FeriasDesportivasEdition,
	type FeriasDesportivasType,
	fetchAllFeriasDesportivasEditions,
	fetchOpenFeriasDesportivasEditions,
	submitFeriasDesportivasEnrollment,
	type TierSelection,
} from "@/api/feriasDesportivas";
import { AthleteSearchStep, EnrollmentSuccess } from "@/components/form";
import { useFormPersistence } from "@/hooks/useFormPersistence";
import { t } from "@/i18n";
import { StepChildInfo } from "./steps/StepChildInfo";
import { StepChildType } from "./steps/StepChildType";
import { StepEditionSelect } from "./steps/StepEditionSelect";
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
	const [step, setStep] = useState<Step>("editionCards");
	const [isAdccaAthlete, setIsAdccaAthlete] = useState(false);

	// Child data
	const [childName, setChildName] = useState("");
	const [childBirthDate, setChildBirthDate] = useState("");

	// Parent data
	const [parentName, setParentName] = useState("");
	const [parentEmail, setParentEmail] = useState("");
	const [parentPhone, setParentPhone] = useState("");

	// Edition + tiers
	const [allEditions, setAllEditions] = useState<FeriasDesportivasEdition[]>([]);
	const [openEditions, setOpenEditions] = useState<FeriasDesportivasEdition[]>([]);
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
		setTierSelections(edition.tiers.map((tier) => ({ tierId: tier.id, quantity: 0 })));
		setStep("childType");
	}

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
				childName,
				childBirthDate,
				isAdccaAthlete,
				selectedTiers: tierSelections.filter((ts) => ts.quantity > 0),
				observations: observations || undefined,
				parentName,
				parentEmail,
				parentPhone: parentPhone || undefined,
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
				{step === "editionCards" && (
					<EditionCardsStep
						editions={allEditions}
						onSelect={handleEditionCardSelect}
						onBack={() => navigate("/inscricoes")}
					/>
				)}

				{step === "childType" && (
					<StepChildType
						onSelectExisting={() => handleChildTypeSelect(true)}
						onSelectNew={() => handleChildTypeSelect(false)}
						onBack={() => setStep("editionCards")}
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
						editions={openEditions}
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
						edition={openEditions.find((e) => e.id === selectedEditionId) ?? null}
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
	onBack: () => void;
}

function EditionCardsStep({ editions, onSelect, onBack }: Readonly<EditionCardsStepProps>) {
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
				<div className="rounded-lg bg-bg-light p-6 text-center text-sm text-text-light">
					{t("ferias.editionCards.noEditions")}
				</div>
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
											<span className="mt-2 inline-block rounded-full bg-green-100 px-2 py-0.5 text-xs font-medium text-green-700">
												{t("ferias.editionCards.open")}
											</span>
											{edition.maxCapacity && (
												<p className="mt-1 text-xs text-text-light">
													{t("ferias.editionCards.spots", {
														count: String(edition.maxCapacity - edition.enrollmentCount),
													})}
												</p>
											)}
										</>
									) : (
										<span className="mt-2 inline-block rounded-full bg-red-100 px-2 py-0.5 text-xs font-medium text-red-600">
											{t("ferias.editionCards.closed")}
										</span>
									)}
								</>
							) : (
								<p className="mt-1 text-xs text-text-light">{t("ferias.editionCards.closed")}</p>
							)}
						</button>
					);
				})}
			</div>

			<div className="pt-4">
				<button
					type="button"
					onClick={onBack}
					className="text-sm text-primary hover:underline cursor-pointer"
				>
					{t("common.back")}
				</button>
			</div>
		</div>
	);
}
