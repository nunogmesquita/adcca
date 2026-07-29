import { useEffect, useState } from "react";
import { useNavigate } from "react-router-dom";
import type { AthleteSearchResult } from "@/api/client";
import {
	type EquipmentItem,
	fetchEquipmentItems,
	type OrderItemDto,
	submitEquipmentOrder,
} from "@/api/equipment";
import { AthleteSearchStep } from "@/components/form";
import { equipmentTexts as t } from "./equipment.texts";
import { StepItemSelect } from "./steps/StepItemSelect";
import { StepOrderSummary } from "./steps/StepOrderSummary";

type Step = "search" | "items" | "summary" | "success";

export function EquipmentOrderPage() {
	const navigate = useNavigate();
	const [step, setStep] = useState<Step>("search");
	const [athleteId, setAthleteId] = useState("");
	const [athleteName, setAthleteName] = useState("");
	const [items, setItems] = useState<EquipmentItem[]>([]);
	const [selections, setSelections] = useState<OrderItemDto[]>([]);
	const [submitting, setSubmitting] = useState(false);
	const [submitError, setSubmitError] = useState<string | null>(null);

	useEffect(() => {
		fetchEquipmentItems()
			.then((data) => {
				setItems(data);
				setSelections(data.map((i) => ({ itemId: i.id, quantity: 0 })));
			})
			.catch(() => setItems([]));
	}, []);

	function handleAthleteSelect(athlete: AthleteSearchResult) {
		setAthleteId(athlete.id);
		setAthleteName(athlete.name);
		setStep("items");
	}

	async function handleSubmit() {
		setSubmitting(true);
		setSubmitError(null);
		try {
			const selectedItems = selections.filter((s) => s.quantity > 0);
			await submitEquipmentOrder({ athleteId, items: selectedItems });
			setStep("success");
		} catch (err) {
			setSubmitError(err instanceof Error ? err.message : "Erro ao submeter encomenda");
		} finally {
			setSubmitting(false);
		}
	}

	return (
		<div>
			<section className="bg-primary py-10 text-center">
				<div className="container">
					<h1 className="font-display text-5xl font-semibold text-white">{t.pageTitle}</h1>
					<p className="mt-1 text-sm text-white/85">{t.pageSubtitle}</p>
				</div>
			</section>

			<div className="container max-w-2xl py-10">
				{step === "search" && (
					<AthleteSearchStep
						title={t.stepSearch.title}
						subtitle={t.stepSearch.subtitle}
						onSelect={handleAthleteSelect}
						onBack={() => navigate("/inscricoes")}
					/>
				)}

				{step === "items" && (
					<StepItemSelect
						items={items}
						selections={selections}
						setSelections={setSelections}
						onBack={() => setStep("search")}
						onNext={() => setStep("summary")}
					/>
				)}

				{step === "summary" && (
					<StepOrderSummary
						athleteName={athleteName}
						items={items}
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
							{t.stepSummary.successTitle}
						</h2>
						<p className="text-sm text-text-light">{t.stepSummary.successMessage}</p>
					</div>
				)}
			</div>
		</div>
	);
}
