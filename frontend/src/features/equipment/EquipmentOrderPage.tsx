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
import { AthleteSearchStep, EnrollmentSuccess } from "@/components/form";
import { PageHero } from "@/components/ui";
import { useFormPersistence } from "@/hooks/useFormPersistence";
import { useStepHistory } from "@/hooks/useStepHistory";
import { t } from "@/i18n";
import { StepInfo } from "./steps/StepInfo";
import { StepItemSelect } from "./steps/StepItemSelect";
import { StepOrderSummary } from "./steps/StepOrderSummary";

type Step = "search" | "info" | "items" | "summary" | "success";

interface EquipmentFormState {
	step: Step;
	athleteId: string;
	athleteName: string;
	selections: OrderItemDto[];
}

export function EquipmentOrderPage() {
	const navigate = useNavigate();
	const { athleteId: urlAthleteId } = useParams<{ athleteId?: string }>();
	const [step, setStep] = useState<Step>(urlAthleteId ? "info" : "search");

	useStepHistory({
		step,
		setStep,
		initialStep: urlAthleteId ? "info" : "search",
		exitSteps: ["success"],
	});

	const [athleteId, setAthleteId] = useState(urlAthleteId ?? "");
	const [athleteName, setAthleteName] = useState("");
	const [itemsData, setItemsData] = useState<EquipmentItemsBySportResponse | null>(null);
	const [selections, setSelections] = useState<OrderItemDto[]>([]);
	const [loadError, setLoadError] = useState<string | null>(null);
	const [submitting, setSubmitting] = useState(false);
	const [submitError, setSubmitError] = useState<string | null>(null);

	// Persistence
	const formState: EquipmentFormState = useMemo(
		() => ({ step, athleteId, athleteName, selections }),
		[step, athleteId, athleteName, selections],
	);

	const restoreState = useCallback(
		(data: EquipmentFormState) => {
			// Don't restore if we came from a URL with athleteId
			if (urlAthleteId) return;
			if (data.step && data.step !== "success") setStep(data.step);
			if (data.athleteId) setAthleteId(data.athleteId);
			if (data.athleteName) setAthleteName(data.athleteName);
			if (data.selections) setSelections(data.selections);
		},
		[urlAthleteId],
	);

	const { clearPersistedState } = useFormPersistence<EquipmentFormState>(
		"enrollment:equipment",
		formState,
		restoreState,
		{ enabled: step !== "search" },
	);

	// Auto-load items when athleteId is set (from URL, restore, or search)
	useEffect(() => {
		const resolvedId = urlAthleteId || athleteId;
		if (!resolvedId || itemsData) return;
		setLoadError(null);
		fetchEquipmentItemsForAthlete(resolvedId)
			.then((data) => {
				setItemsData(data);
				// Only init selections if they weren't restored from persistence
				if (selections.length === 0) {
					const allItems = [...Object.values(data.kits).flat(), ...data.extras];
					setSelections(allItems.map((i) => ({ itemId: i.id, quantity: 0, size: null })));
				}
			})
			.catch((err) => {
				setLoadError(err instanceof Error ? err.message : t("equipment.errorLoading"));
				setStep("search");
			});
	}, [urlAthleteId, athleteId, itemsData, selections.length]);

	function handleAthleteSelect(athlete: AthleteSearchResult) {
		setAthleteId(athlete.id);
		setAthleteName(athlete.name);
		setLoadError(null);
		fetchEquipmentItemsForAthlete(athlete.id)
			.then((data) => {
				setItemsData(data);
				const allItems = [...Object.values(data.kits).flat(), ...data.extras];
				setSelections(allItems.map((i) => ({ itemId: i.id, quantity: 0, size: null })));
				setStep("info");
			})
			.catch((err) => {
				setLoadError(err instanceof Error ? err.message : t("equipment.errorLoading"));
			});
	}

	function getAllItems(): EquipmentItem[] {
		if (!itemsData) return [];
		return [...Object.values(itemsData.kits).flat(), ...itemsData.extras];
	}

	async function handleSubmit() {
		setSubmitting(true);
		setSubmitError(null);
		try {
			const selectedItems = selections.filter((s) => s.quantity > 0);
			await submitEquipmentOrder({ athleteId, items: selectedItems });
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
				{step === "search" && (
					<>
						<AthleteSearchStep
							title={t("equipment.stepSearch.title")}
							subtitle={t("equipment.stepSearch.subtitle")}
							onSelect={handleAthleteSelect}
							onBack={() => navigate("/")}
						/>
						{loadError && <p className="mt-4 text-sm text-red-600">{loadError}</p>}
					</>
				)}

				{step === "info" && (
					<StepInfo onBack={() => setStep("search")} onNext={() => setStep("items")} />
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
