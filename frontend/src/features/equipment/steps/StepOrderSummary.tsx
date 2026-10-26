import type { AthleteKit, EquipmentItem } from "@/api/equipment";
import { FormStep, NavButtons } from "@/components/form";
import { t } from "@/i18n";
import {
	hasSelection,
	isKitSelected,
	type OrderSelection,
	orderTotal,
	selectedExtras,
} from "../orderSelection";

interface StepOrderSummaryProps {
	athleteName: string;
	kits: AthleteKit[];
	extras: EquipmentItem[];
	selection: OrderSelection;
	submitting: boolean;
	submitError: string | null;
	onBack: () => void;
	onSubmit: () => void;
}

export function StepOrderSummary({
	athleteName,
	kits,
	extras,
	selection,
	submitting,
	submitError,
	onBack,
	onSubmit,
}: Readonly<StepOrderSummaryProps>) {
	const chosenKits = kits.filter((kit) => isKitSelected(kit.name, selection));
	const totalPrice = orderTotal(kits, extras, selection);

	return (
		<FormStep title={t("equipment.stepSummary.title")}>
			<div className="space-y-3 border border-outline bg-surface p-4">
				<div className="flex justify-between text-sm">
					<span className="text-text-muted">{t("equipment.stepSummary.athlete")}</span>
					<span className="text-on-surface font-medium">{athleteName}</span>
				</div>

				<div className="border-t border-outline pt-3 space-y-4">
					{/* Each chosen kit is a section: one price, then its items with their sizes */}
					{chosenKits.map((kit) => (
						<div key={kit.name} className="space-y-1.5">
							<div className="flex justify-between gap-4 text-sm font-medium">
								<span>{t("admin.equipment.kitPrefix", { name: kit.name })}</span>
								<span className="whitespace-nowrap">
									{t("common.currency.eur", { amount: kit.price.toFixed(2) })}
								</span>
							</div>
							{kit.items.map((item) => {
								const size = selection.kits[kit.name]?.[item.id];
								return (
									<div key={item.id} className="flex justify-between text-xs text-text-muted pl-3">
										<span>
											{item.name}
											{size && (
												<span className="ml-1">
													({t("equipment.stepSummary.size")}: {size})
												</span>
											)}{" "}
											× 1
										</span>
									</div>
								);
							})}
						</div>
					))}

					{/* Loose items one by one */}
					{selectedExtras(selection).map((sel) => {
						const item = extras.find((i) => i.id === sel.itemId);
						return (
							<div key={sel.itemId} className="flex justify-between gap-4 text-sm">
								<span>
									{item?.name}
									{sel.size && (
										<span className="ml-1 text-xs text-text-muted">
											({t("equipment.stepSummary.size")}: {sel.size})
										</span>
									)}{" "}
									× {sel.quantity}
								</span>
								<span className="whitespace-nowrap">
									{t("common.currency.eur", {
										amount: ((item?.price ?? 0) * sel.quantity).toFixed(2),
									})}
								</span>
							</div>
						);
					})}
				</div>

				<div className="border-t border-outline pt-3 flex justify-between gap-4 text-base font-semibold">
					<span>{t("equipment.stepSummary.totalLabel")}</span>
					<span className="whitespace-nowrap">
						{t("common.currency.eur", { amount: totalPrice.toFixed(2) })}
					</span>
				</div>
			</div>

			{submitError && (
				<p role="alert" className="text-body-sm text-status-danger-text">
					{submitError}
				</p>
			)}

			<NavButtons
				onBack={onBack}
				onNext={onSubmit}
				canProceed={hasSelection(selection)}
				nextLabel={t("equipment.stepSummary.submitButton")}
				loading={submitting}
				loadingText={t("equipment.stepSummary.submitting")}
			/>
		</FormStep>
	);
}
