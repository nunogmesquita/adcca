import type { EquipmentItem, OrderItemDto } from "@/api/equipment";
import { FormStep, NavButtons } from "@/components/form";
import { t } from "@/i18n";
import {
	kitPriceOf,
	isKitSelected as kitSelected,
	orderTotal,
	selectedLines,
} from "../orderSelection";

interface StepOrderSummaryProps {
	athleteName: string;
	items: EquipmentItem[];
	kits: Record<string, EquipmentItem[]>;
	kitPrices: Record<string, number>;
	selections: OrderItemDto[];
	submitting: boolean;
	submitError: string | null;
	onBack: () => void;
	onSubmit: () => void;
}

export function StepOrderSummary({
	athleteName,
	items,
	kits,
	kitPrices,
	selections,
	submitting,
	submitError,
	onBack,
	onSubmit,
}: Readonly<StepOrderSummaryProps>) {
	const selectedItems = selectedLines(selections);

	const sports = Object.keys(kits);
	const isKitSelected = (sport: string) => kitSelected(kits[sport] ?? [], selections);

	// Collect which items belong to a selected kit (to avoid double-counting)
	const kitItemIds = new Set<string>();
	for (const sport of sports) {
		if (isKitSelected(sport)) {
			for (const item of kits[sport] ?? []) {
				kitItemIds.add(item.id);
			}
		}
	}

	// Total: kit prices for complete kits + individual prices for extras
	const totalPrice = orderTotal(kits, kitPrices, items, selections);

	return (
		<FormStep title={t("equipment.stepSummary.title")}>
			<div className="space-y-3 border border-outline bg-surface p-4">
				<div className="flex justify-between text-sm">
					<span className="text-text-muted">{t("equipment.stepSummary.athlete")}</span>
					<span className="text-on-surface font-medium">{athleteName}</span>
				</div>

				<div className="border-t border-outline pt-3 space-y-4">
					{/* Render selected kits as grouped sections */}
					{sports.map((sport) => {
						if (!isKitSelected(sport)) return null;
						const kitItems = kits[sport] ?? [];
						const kitPrice = kitPriceOf(kitItems, kitPrices, sport) ?? 0;
						return (
							<div key={sport} className="space-y-1.5">
								<div className="flex justify-between gap-4 text-sm font-medium">
									<span>{t("admin.equipment.kitPrefix", { name: sport })}</span>
									<span className="whitespace-nowrap">
										{t("common.currency.eur", { amount: kitPrice.toFixed(2) })}
									</span>
								</div>
								{kitItems.map((item) => {
									const sel = selectedItems.find((s) => s.itemId === item.id);
									if (!sel) return null;
									return (
										<div
											key={item.id}
											className="flex justify-between text-xs text-text-muted pl-3"
										>
											<span>
												{item.name}
												{sel.size && (
													<span className="ml-1">
														({t("equipment.stepSummary.size")}: {sel.size})
													</span>
												)}{" "}
												× {sel.quantity}
											</span>
										</div>
									);
								})}
							</div>
						);
					})}

					{/* Render non-kit (extra) items individually */}
					{selectedItems
						.filter((sel) => !kitItemIds.has(sel.itemId))
						.map((sel) => {
							const item = items.find((i) => i.id === sel.itemId);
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
				canProceed
				nextLabel={t("equipment.stepSummary.submitButton")}
				loading={submitting}
				loadingText={t("equipment.stepSummary.submitting")}
			/>
		</FormStep>
	);
}
