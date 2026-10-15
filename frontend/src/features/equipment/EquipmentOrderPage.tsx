import { useCallback, useEffect, useMemo, useState } from "react";
import { useNavigate, useParams } from "react-router";
import type { AthleteSearchResult } from "@/api/client";
import {
	type EquipmentItem,
	type EquipmentItemsBySportResponse,
	fetchEquipmentItemsForAthlete,
	type OrderItemDto,
	submitEquipmentOrder,
} from "@/api/equipment";
import { getParentVerificationToken } from "@/api/parentVerification";
import { EnrollmentSuccess, Stepper, type StepperStep } from "@/components/form";
import { PageHero } from "@/components/ui";
import { AthletePicker } from "@/features/enrollment/components/AthletePicker";
import { ParentVerificationGate } from "@/features/enrollment/components/ParentVerificationGate";
import { useFormPersistence } from "@/hooks/useFormPersistence";
import { useStepHistory } from "@/hooks/useStepHistory";
import { t } from "@/i18n";
import { StepInfo } from "./steps/StepInfo";
import { StepItemSelect } from "./steps/StepItemSelect";
import { StepOrderSummary } from "./steps/StepOrderSummary";

type Step = "verify" | "pick" | "info" | "items" | "summary" | "success";

/** The order's steps; "pick" only appears when the verified parent has more than one athlete. */
function orderSteps(withPick: boolean): StepperStep<Exclude<Step, "success">>[] {
	return [
		{ key: "verify", label: t("equipment.steps.verify") },
		...(withPick ? [{ key: "pick" as const, label: t("equipment.steps.pick") }] : []),
		{ key: "info", label: t("equipment.steps.info") },
		{ key: "items", label: t("equipment.steps.items") },
		{ key: "summary", label: t("equipment.steps.summary") },
	];
}

interface EquipmentFormState {
	step: Step;
	athleteId: string;
	athleteName: string;
	selections: OrderItemDto[];
}

export function EquipmentOrderPage() {
	const navigate = useNavigate();
	const { athleteId: urlAthleteId } = useParams<{ athleteId?: string }>();
	// Submission is email-OTP gated, so every visitor starts at the verification step — even when a
	// deep link carries an athleteId (the server still enforces ownership on submit).
	const [step, setStep] = useState<Step>("verify");

	useStepHistory({
		step,
		setStep,
		initialStep: "verify",
		exitSteps: ["success"],
	});

	const [athletes, setAthletes] = useState<AthleteSearchResult[] | null>(null);
	const [athleteId, setAthleteId] = useState(urlAthleteId ?? "");
	const [athleteName, setAthleteName] = useState("");
	const [itemsData, setItemsData] = useState<EquipmentItemsBySportResponse | null>(null);
	const [selections, setSelections] = useState<OrderItemDto[]>([]);
	const [loadError, setLoadError] = useState<string | null>(null);
	const [submitting, setSubmitting] = useState(false);
	const [submitError, setSubmitError] = useState<string | null>(null);

	// Persistence (only once past the gated steps; never restore back into verify/pick)
	const formState: EquipmentFormState = useMemo(
		() => ({ step, athleteId, athleteName, selections }),
		[step, athleteId, athleteName, selections],
	);

	const restoreState = useCallback((data: EquipmentFormState) => {
		// Only restore the in-progress order steps; verification is session-scoped and not persisted.
		const restorableSteps: Step[] = ["info", "items", "summary"];
		if (data.step && restorableSteps.includes(data.step)) setStep(data.step);
		if (data.athleteId) setAthleteId(data.athleteId);
		if (data.athleteName) setAthleteName(data.athleteName);
		if (data.selections) setSelections(data.selections);
	}, []);

	const { clearPersistedState } = useFormPersistence<EquipmentFormState>(
		"enrollment:equipment",
		formState,
		restoreState,
		{ enabled: step === "info" || step === "items" || step === "summary" },
	);

	function loadItemsFor(id: string, name: string) {
		setLoadError(null);
		fetchEquipmentItemsForAthlete(id)
			.then((data) => {
				setItemsData(data);
				const allItems = [...Object.values(data.kits).flat(), ...data.extras];
				setSelections(allItems.map((i) => ({ itemId: i.id, quantity: 0, size: null })));
				setAthleteId(id);
				setAthleteName(name);
				setStep("info");
			})
			.catch((err) => {
				setLoadError(err instanceof Error ? err.message : t("equipment.errorLoading"));
			});
	}

	function handleVerified(_token: string, owned: AthleteSearchResult[]) {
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

	function getAllItems(): EquipmentItem[] {
		if (!itemsData) return [];
		return [...Object.values(itemsData.kits).flat(), ...itemsData.extras];
	}

	// Re-load items after a persistence restore that put us past the gate without itemsData in memory.
	useEffect(() => {
		if (!itemsData && athleteId && (step === "info" || step === "items" || step === "summary")) {
			fetchEquipmentItemsForAthlete(athleteId)
				.then((data) => {
					setItemsData(data);
					if (selections.length === 0) {
						const allItems = [...Object.values(data.kits).flat(), ...data.extras];
						setSelections(allItems.map((i) => ({ itemId: i.id, quantity: 0, size: null })));
					}
				})
				.catch((err) => {
					setLoadError(err instanceof Error ? err.message : t("equipment.errorLoading"));
					setStep("verify");
				});
		}
	}, [itemsData, athleteId, step, selections.length]);

	async function handleSubmit() {
		setSubmitting(true);
		setSubmitError(null);
		try {
			const selectedItems = selections.filter((s) => s.quantity > 0);
			await submitEquipmentOrder({ athleteId, items: selectedItems }, getParentVerificationToken());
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
			<PageHero
				image="/images/adcca/adcca10.jpg"
				title={t("equipment.pageTitle")}
				subtitle={t("equipment.pageSubtitle")}
			/>

			<div className="container max-w-2xl py-10">
				{step !== "success" && (
					<Stepper
						steps={orderSteps(Boolean(athletes && athletes.length > 1))}
						current={step}
						label={t("equipment.stepperLabel")}
					/>
				)}
				{step === "verify" && (
					<div className="space-y-5">
						<h2 className="font-heading text-2xl font-semibold text-gray-800">
							{t("equipment.stepVerify.title")}
						</h2>
						<p className="text-sm text-text-light">{t("equipment.stepVerify.subtitle")}</p>
						<ParentVerificationGate onVerified={handleVerified} />
						{loadError && <p className="mt-4 text-sm text-primary">{loadError}</p>}
					</div>
				)}

				{step === "pick" && athletes && (
					<div className="space-y-5">
						<h2 className="font-heading text-2xl font-semibold text-gray-800">
							{t("equipment.stepPick.title")}
						</h2>
						<p className="text-sm text-text-light">{t("equipment.stepPick.subtitle")}</p>
						<AthletePicker athletes={athletes} onSelect={handleAthleteSelect} />
						{loadError && <p className="mt-4 text-sm text-primary">{loadError}</p>}
					</div>
				)}

				{step === "info" && (
					<StepInfo
						onBack={() => setStep(athletes && athletes.length > 1 ? "pick" : "verify")}
						onNext={() => setStep("items")}
					/>
				)}

				{step === "items" && itemsData && (
					<StepItemSelect
						kits={itemsData.kits}
						kitPrices={itemsData.kitPrices}
						extras={itemsData.extras}
						selections={selections}
						setSelections={setSelections}
						onBack={() => setStep("info")}
						onNext={() => setStep("summary")}
					/>
				)}

				{step === "summary" && itemsData && (
					<StepOrderSummary
						athleteName={athleteName}
						items={getAllItems()}
						kits={itemsData.kits}
						kitPrices={itemsData.kitPrices}
						selections={selections}
						submitting={submitting}
						submitError={submitError}
						onBack={() => setStep("items")}
						onSubmit={handleSubmit}
					/>
				)}

				{step === "success" && (
					<EnrollmentSuccess
						title={t("equipment.stepSummary.successTitle")}
						subtitle={t("equipment.stepSummary.successMessage")}
						onConclude={() => navigate("/")}
					/>
				)}
			</div>
		</div>
	);
}
