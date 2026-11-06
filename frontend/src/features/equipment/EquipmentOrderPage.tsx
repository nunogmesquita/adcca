import { useCallback, useEffect, useMemo, useState } from "react";
import { useNavigate, useParams } from "react-router";
import type { AthleteSearchResult } from "@/api/client";
import {
	type AthleteEquipmentResponse,
	fetchEquipmentItemsForAthlete,
	submitEquipmentOrder,
} from "@/api/equipment";
import { getParentVerificationToken } from "@/api/parentVerification";
import { EnrollmentSuccess, FormPageHeader, Stepper, type StepperStep } from "@/components/form";
import { BackButton } from "@/components/ui";
import { AthletePicker, activeAthletes } from "@/features/enrollment/components/AthletePicker";
import { ParentVerificationGate } from "@/features/enrollment/components/ParentVerificationGate";
import { usePortalReturn } from "@/features/parent/usePortalReturn";
import { useFormPersistence } from "@/hooks/useFormPersistence";
import { usePageMeta } from "@/hooks/usePageMeta";
import { useStepHistory } from "@/hooks/useStepHistory";
import { t } from "@/i18n";
import { emptySelection, type OrderSelection, toOrderLines } from "./orderSelection";
import { StepInfo } from "./steps/StepInfo";
import { StepItemSelect } from "./steps/StepItemSelect";
import { StepOrderSummary } from "./steps/StepOrderSummary";

type Step = "verify" | "pick" | "info" | "items" | "summary" | "success";

const ORDER_STEPS: StepperStep<Exclude<Step, "success">>[] = [
	{ key: "verify", label: t("equipment.steps.verify") },
	{ key: "pick", label: t("equipment.steps.pick") },
	{ key: "info", label: t("equipment.steps.info") },
	{ key: "items", label: t("equipment.steps.items") },
	{ key: "summary", label: t("equipment.steps.summary") },
];

interface EquipmentFormState {
	step: Step;
	athleteId: string;
	athleteName: string;
	selection: OrderSelection;
}

export function EquipmentOrderPage() {
	usePageMeta({ title: t("equipment.pageTitle"), description: t("equipment.pageSubtitle") });
	const navigate = useNavigate();
	const portal = usePortalReturn();
	const { athleteId: urlAthleteId } = useParams<{ athleteId?: string }>();
	// Submission is email-OTP gated, so every visitor starts at the verification step — even when a
	// deep link carries an athleteId (the server still enforces ownership on submit).
	const [step, setStep] = useState<Step>("verify");

	const goBack = useStepHistory({
		step,
		setStep,
		initialStep: "verify",
		exitSteps: ["success"],
	});

	const [athletes, setAthletes] = useState<AthleteSearchResult[] | null>(null);
	const [athleteId, setAthleteId] = useState(urlAthleteId ?? "");
	const [athleteName, setAthleteName] = useState("");
	const [itemsData, setItemsData] = useState<AthleteEquipmentResponse | null>(null);
	const [selection, setSelection] = useState<OrderSelection>(emptySelection([]));
	const [loadError, setLoadError] = useState<string | null>(null);
	const [submitting, setSubmitting] = useState(false);
	const [submitError, setSubmitError] = useState<string | null>(null);

	// Persistence (only once past the gated steps; never restore back into verify/pick)
	const formState: EquipmentFormState = useMemo(
		() => ({ step, athleteId, athleteName, selection }),
		[step, athleteId, athleteName, selection],
	);

	const restoreState = useCallback((data: EquipmentFormState) => {
		// Only restore the in-progress order steps; verification is session-scoped and not persisted.
		const restorableSteps: Step[] = ["info", "items", "summary"];
		if (data.step && restorableSteps.includes(data.step)) setStep(data.step);
		if (data.athleteId) setAthleteId(data.athleteId);
		if (data.athleteName) setAthleteName(data.athleteName);
		if (data.selection) setSelection(data.selection);
	}, []);

	const { clearPersistedState } = useFormPersistence<EquipmentFormState>(
		"enrollment:equipment:v2",
		formState,
		restoreState,
		{ enabled: step === "info" || step === "items" || step === "summary" },
	);

	function loadItemsFor(id: string, name: string) {
		setLoadError(null);
		fetchEquipmentItemsForAthlete(id)
			.then((data) => {
				setItemsData(data);
				setSelection(emptySelection(data.extras));
				setAthleteId(id);
				setAthleteName(name);
				setStep("info");
			})
			.catch((err) => {
				setLoadError(err instanceof Error ? err.message : t("equipment.errorLoading"));
			});
	}

	function handleVerified(_token: string, all: AthleteSearchResult[]) {
		const owned = activeAthletes(all);
		setAthletes(owned);
		// If the deep-link athleteId belongs to the verified parent, skip the picker.
		const match = urlAthleteId ? owned.find((a) => a.id === urlAthleteId) : undefined;
		if (match) {
			loadItemsFor(match.id, match.name);
		} else {
			setStep("pick");
		}
	}

	function handleAthleteSelect(id: string) {
		const picked = athletes?.find((a) => a.id === id);
		loadItemsFor(id, picked?.name ?? "");
	}

	// Re-load items after a persistence restore that put us past the gate without itemsData in memory.
	useEffect(() => {
		if (!itemsData && athleteId && (step === "info" || step === "items" || step === "summary")) {
			fetchEquipmentItemsForAthlete(athleteId)
				.then((data) => {
					setItemsData(data);
					if (selection.extras.length === 0) setSelection(emptySelection(data.extras));
				})
				.catch((err) => {
					setLoadError(err instanceof Error ? err.message : t("equipment.errorLoading"));
					setStep("verify");
				});
		}
	}, [itemsData, athleteId, step, selection.extras.length]);

	async function handleSubmit() {
		setSubmitting(true);
		setSubmitError(null);
		try {
			await submitEquipmentOrder(
				{ athleteId, ...toOrderLines(selection) },
				getParentVerificationToken(),
			);
			clearPersistedState();
			setStep("success");
		} catch (err) {
			setSubmitError(err instanceof Error ? err.message : t("equipment.stepSummary.submitError"));
		} finally {
			setSubmitting(false);
		}
	}

	return (
		<div>
			<FormPageHeader title={t("equipment.pageTitle")} subtitle={t("equipment.pageSubtitle")} />

			<div className="container max-w-2xl py-10">
				{step !== "success" && (
					<Stepper steps={ORDER_STEPS} current={step} label={t("equipment.stepperLabel")} />
				)}
				{step === "verify" && (
					<div className="space-y-5">
						<h2 className="text-headline-lg text-on-surface">{t("equipment.stepVerify.title")}</h2>
						<p className="text-body-md text-on-surface-variant">
							{t("equipment.stepVerify.subtitle")}
						</p>
						<ParentVerificationGate onVerified={handleVerified} />
						{loadError && <p className="mt-4 text-sm text-primary">{loadError}</p>}
						<BackButton to={portal.done("/inscricoes")} />
					</div>
				)}

				{step === "pick" && athletes && (
					<div className="space-y-5">
						<h2 className="text-headline-lg text-on-surface">{t("equipment.stepPick.title")}</h2>
						<p className="text-body-md text-on-surface-variant">
							{t("equipment.stepPick.subtitle")}
						</p>
						<AthletePicker
							athletes={athletes}
							onSelect={handleAthleteSelect}
							onChangeEmail={() => {
								setAthletes(null);
								setStep("verify");
							}}
						/>
						{loadError && <p className="mt-4 text-sm text-primary">{loadError}</p>}
						<BackButton to={portal.done("/inscricoes")} />
					</div>
				)}

				{step === "info" && (
					<StepInfo
						onBack={() => goBack(athletes ? "pick" : "verify")}
						onNext={() => setStep("items")}
					/>
				)}

				{step === "items" && itemsData && (
					<StepItemSelect
						kits={itemsData.kits}
						extras={itemsData.extras}
						selection={selection}
						setSelection={setSelection}
						onBack={() => goBack("info")}
						onNext={() => setStep("summary")}
					/>
				)}

				{step === "summary" && itemsData && (
					<StepOrderSummary
						athleteName={athleteName}
						kits={itemsData.kits}
						extras={itemsData.extras}
						selection={selection}
						submitting={submitting}
						submitError={submitError}
						onBack={() => goBack("items")}
						onSubmit={handleSubmit}
					/>
				)}

				{step === "success" && (
					<EnrollmentSuccess
						title={t("equipment.stepSummary.successTitle")}
						subtitle={t("equipment.stepSummary.successMessage")}
						onConclude={() => navigate(portal.done("/"))}
					/>
				)}
			</div>
		</div>
	);
}
