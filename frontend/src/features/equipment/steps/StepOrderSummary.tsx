import type { EquipmentItem, OrderItemDto } from "@/api/equipment";
import { Button } from "@/components/ui";
import { t } from "@/i18n";

interface StepOrderSummaryProps {
	athleteName: string;
	items: EquipmentItem[];
	selections: OrderItemDto[];
	submitting: boolean;
	submitError: string | null;
	onBack: () => void;
	onSubmit: () => void;
}

export function StepOrderSummary({
	athleteName,
	items,
	selections,
	submitting,
	submitError,
	onBack,
	onSubmit,
}: Readonly<StepOrderSummaryProps>) {
	const selectedItems = selections.filter((s) => s.quantity > 0);
	const totalPrice = selectedItems.reduce((sum, sel) => {
		const item = items.find((i) => i.id === sel.itemId);
		return sum + (item?.price ?? 0) * sel.quantity;
	}, 0);

	return (
		<div className="space-y-5">
			<h2 className="font-heading text-2xl font-semibold text-gray-800">
				{t("equipment.stepSummary.title")}
			</h2>

			<div className="space-y-3 rounded-lg border border-border p-4">
				<div className="flex justify-between text-sm">
					<span className="text-text-light">{t("equipment.stepSummary.athlete")}</span>
					<span className="text-gray-800 font-medium">{athleteName}</span>
				</div>

				<div className="border-t border-border pt-3 space-y-1">
					{selectedItems.map((sel) => {
						const item = items.find((i) => i.id === sel.itemId);
						return (
							<div key={sel.itemId} className="flex justify-between text-sm">
								<span>
									{item?.name}
									{sel.size && <span className="ml-1 text-xs text-text-light">({sel.size})</span>} ×{" "}
									{sel.quantity}
								</span>
								<span>{((item?.price ?? 0) * sel.quantity).toFixed(2)} EUR</span>
							</div>
						);
					})}
				</div>

				<div className="border-t border-border pt-3 flex justify-between text-base font-semibold">
					<span>{t("equipment.stepSummary.totalLabel")}</span>
					<span>{totalPrice.toFixed(2)} EUR</span>
				</div>
			</div>

			{submitError && <p className="text-sm text-red-600">{submitError}</p>}

			<div className="flex items-center justify-between pt-4">
				<button
					type="button"
					onClick={onBack}
					className="text-sm font-medium text-text-light hover:text-text cursor-pointer"
				>
					{t("common.back")}
				</button>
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
