import { useEffect, useState } from "react";
import { useNavigate, useParams } from "react-router-dom";
import type { AthleteSearchResult } from "@/api/client";
import {
	type EquipmentItem,
	type EquipmentItemsBySportResponse,
	fetchEquipmentItemsForAthlete,
	type OrderItemDto,
	submitEquipmentOrder,
} from "@/api/equipment";
import { AthleteSearchStep } from "@/components/form";
import { t } from "@/i18n";
import { StepInfo } from "./steps/StepInfo";
import { StepItemSelect } from "./steps/StepItemSelect";
import { StepOrderSummary } from "./steps/StepOrderSummary";

type Step = "search" | "info" | "items" | "summary" | "success";

export function EquipmentOrderPage() {
	const navigate = useNavigate();
	const { athleteId: urlAthleteId } = useParams<{ athleteId?: string }>();
	const [step, setStep] = useState<Step>(urlAthleteId ? "info" : "search");
	const [athleteId, setAthleteId] = useState(urlAthleteId ?? "");
	const [athleteName, setAthleteName] = useState("");
	const [itemsData, setItemsData] = useState<EquipmentItemsBySportResponse | null>(null);
	const [selections, setSelections] = useState<OrderItemDto[]>([]);
	const [loadError, setLoadError] = useState<string | null>(null);
	const [submitting, setSubmitting] = useState(false);
	const [submitError, setSubmitError] = useState<string | null>(null);

	// Auto-load when athleteId comes from URL
	useEffect(() => {
		if (!urlAthleteId) return;
		setLoadError(null);
		fetchEquipmentItemsForAthlete(urlAthleteId)
			.then((data) => {
				setItemsData(data);
				const allItems = [...Object.values(data.kits).flat(), ...data.extras];
				setSelections(allItems.map((i) => ({ itemId: i.id, quantity: 0, size: null })));
			})
			.catch((err) => {
				setLoadError(err instanceof Error ? err.message : t("equipment.errorLoading"));
				setStep("search");
			});
	}, [urlAthleteId]);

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
			setStep("success");
		} catch (err) {
			setSubmitError(err instanceof Error ? err.message : t("equipment.stepSummary.submitError"));
		} finally {
			setSubmitting(false);
		}
	}

	return (
		<div>
			<section className="bg-primary py-10 text-center">
				<div className="container">
					<h1 className="font-display text-5xl font-semibold text-white">
						{t("equipment.pageTitle")}
					</h1>
					<p className="mt-1 text-sm text-white/85">{t("equipment.pageSubtitle")}</p>
				</div>
			</section>

			<div className="container max-w-2xl py-10">
				{step === "search" && (
					<>
						<AthleteSearchStep
							title={t("equipment.stepSearch.title")}
							subtitle={t("equipment.stepSearch.subtitle")}
							onSelect={handleAthleteSelect}
							onBack={() => navigate("/inscricoes")}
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

				{step === "summary" && (
					<StepOrderSummary
						athleteName={athleteName}
						items={getAllItems()}
						selections={selections}
						submitting={submitting}
						submitError={submitError}
						onBack={() => setStep("items")}
						onSubmit={handleSubmit}
					/>
				)}

				{step === "success" && (
					<div className="text-center py-12 space-y-4">
						<div className="text-4xl">✅</div>
						<h2 className="font-heading text-2xl font-semibold text-gray-800">
							{t("equipment.stepSummary.successTitle")}
						</h2>
						<p className="text-sm text-text-light">{t("equipment.stepSummary.successMessage")}</p>
					</div>
				)}
			</div>
		</div>
	);
}
