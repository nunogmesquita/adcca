import { useState } from "react";
import { useNavigate, useParams } from "react-router";
import type { AthleteSearchResult } from "@/api/client";
import {
	type AthleteEquipmentResponse,
	fetchEquipmentItemsForAthlete,
	submitEquipmentOrder,
} from "@/api/equipment";
import { getParentVerificationToken } from "@/api/parentVerification";
import {
	EnrollmentSuccess,
	FormPageHeader,
	FormStep,
	Stepper,
	type StepperStep,
} from "@/components/form";
import { Alert, BackButton } from "@/components/ui";
import { AthletePicker, activeAthletes } from "@/features/enrollment/components/AthletePicker";
import { ParentVerificationGate } from "@/features/enrollment/components/ParentVerificationGate";
import { usePortalReturn } from "@/features/parent/usePortalReturn";
import { usePageMeta } from "@/hooks/usePageMeta";
import { useStepHistory } from "@/hooks/useStepHistory";
import { t } from "@/i18n";
import { errorMessage } from "@/utils/errorMessage";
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
	const [athlete, setAthlete] = useState<AthleteSearchResult | null>(null);
	const [itemsData, setItemsData] = useState<AthleteEquipmentResponse | null>(null);
	const [selection, setSelection] = useState<OrderSelection>(emptySelection([]));
	const [loadError, setLoadError] = useState<string | null>(null);
	const [submitting, setSubmitting] = useState(false);
	const [submitError, setSubmitError] = useState<string | null>(null);

	function loadItemsFor(picked: AthleteSearchResult) {
		setLoadError(null);
		fetchEquipmentItemsForAthlete(picked.id)
			.then((data) => {
				setItemsData(data);
				setSelection(emptySelection(data.extras));
				setAthlete(picked);
				setStep("info");
			})
			.catch((err) => {
				setLoadError(errorMessage(err, t("equipment.errorLoading")));
			});
	}

	function handleVerified(all: AthleteSearchResult[]) {
		const owned = activeAthletes(all);
		setAthletes(owned);
		// If the deep-link athleteId belongs to the verified parent, skip the picker.
		const match = urlAthleteId ? owned.find((a) => a.id === urlAthleteId) : undefined;
		if (match) loadItemsFor(match);
		else setStep("pick");
	}

	async function handleSubmit() {
		if (!athlete) return;
		setSubmitting(true);
		setSubmitError(null);
		try {
			await submitEquipmentOrder(
				{ athleteId: athlete.id, ...toOrderLines(selection) },
				getParentVerificationToken(),
			);
			setStep("success");
		} catch (err) {
			setSubmitError(errorMessage(err, t("equipment.stepSummary.submitError")));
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
					<FormStep
						title={t("equipment.stepVerify.title")}
						subtitle={t("equipment.stepVerify.subtitle")}
					>
						<ParentVerificationGate onVerified={handleVerified} />
						{loadError && <Alert>{loadError}</Alert>}
						<BackButton to={portal.done("/inscricoes")} />
					</FormStep>
				)}

				{step === "pick" && athletes && (
					<FormStep
						title={t("equipment.stepPick.title")}
						subtitle={t("equipment.stepPick.subtitle")}
					>
						<AthletePicker
							athletes={athletes}
							onSelect={loadItemsFor}
							onChangeEmail={() => {
								setAthletes(null);
								setStep("verify");
							}}
						/>
						{loadError && <Alert>{loadError}</Alert>}
						<BackButton to={portal.done("/inscricoes")} />
					</FormStep>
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

				{step === "summary" && athlete && itemsData && (
					<StepOrderSummary
						athleteName={athlete.name}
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
