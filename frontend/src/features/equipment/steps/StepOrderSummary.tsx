import type { EquipmentItem, OrderItemDto } from "@/api/equipment";
import { Button } from "@/components/ui";
import { t } from "@/i18n";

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
	const selectedItems = selections.filter((s) => s.quantity > 0);

	const sports = Object.keys(kits);

	function isKitSelected(sport: string): boolean {
		const kitItems = kits[sport] ?? [];
		return (
			kitItems.length > 0 &&
			kitItems.every((item) => {
				const sel = selections.find((s) => s.itemId === item.id);
				return sel && sel.quantity > 0;
			})
		);
	}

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
	const totalPrice = (() => {
		let sum = 0;
		for (const sport of sports) {
			if (isKitSelected(sport)) {
				sum += kitPrices[sport] ?? 0;
			}
		}
		for (const sel of selectedItems) {
			if (kitItemIds.has(sel.itemId)) continue;
			const item = items.find((i) => i.id === sel.itemId);
			sum += (item?.price ?? 0) * sel.quantity;
		}
		return sum;
	})();

	return (
		<div className="space-y-5">
			<h2 className="font-heading text-2xl font-semibold text-gray-800">
				{t("equipment.stepSummary.title")}
			</h2>

			<div className="space-y-3 rounded-lg border border-border bg-white p-4">
				<div className="flex justify-between text-sm">
					<span className="text-text-light">{t("equipment.stepSummary.athlete")}</span>
					<span className="text-gray-800 font-medium">{athleteName}</span>
				</div>

				<div className="border-t border-border pt-3 space-y-1">
					{/* Render selected kits as grouped sections */}
					{sports.map((sport) => {
						if (!isKitSelected(sport)) return null;
						const kitItems = kits[sport] ?? [];
						const kitPrice = kitPrices[sport] ?? 0;
						return (
							<div key={sport} className="space-y-0.5">
								<div className="flex justify-between text-sm font-medium">
									<span>{t("admin.equipment.kitPrefix", { name: sport })}</span>
									<span>{t("common.currency.eur", { amount: kitPrice.toFixed(2) })}</span>
								</div>
								{kitItems.map((item) => {
									const sel = selectedItems.find((s) => s.itemId === item.id);
									if (!sel) return null;
									return (
										<div
											key={item.id}
											className="flex justify-between text-xs text-text-light pl-3"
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
								<div key={sel.itemId} className="flex justify-between text-sm">
									<span>
										{item?.name}
										{sel.size && (
											<span className="ml-1 text-xs text-text-light">
												({t("equipment.stepSummary.size")}: {sel.size})
											</span>
										)}{" "}
										× {sel.quantity}
									</span>
									<span>
										{t("common.currency.eur", {
											amount: ((item?.price ?? 0) * sel.quantity).toFixed(2),
										})}
									</span>
								</div>
							);
						})}
				</div>

				<div className="border-t border-border pt-3 flex justify-between text-base font-semibold">
					<span>{t("equipment.stepSummary.totalLabel")}</span>
					<span>{t("common.currency.eur", { amount: totalPrice.toFixed(2) })}</span>
				</div>
			</div>

			{submitError && <p className="text-sm text-red-600">{submitError}</p>}

			<div className="flex items-center justify-between pt-4">
				<Button variant="ghost" size="sm" onClick={onBack}>
					{t("common.back")}
				</Button>
				<Button
					onClick={onSubmit}
					loading={submitting}
					loadingText={t("equipment.stepSummary.submitting")}
				>
					{t("equipment.stepSummary.submitButton")}
				</Button>
			</div>
		</div>
	);
}
