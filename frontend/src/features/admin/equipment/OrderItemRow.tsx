import type { EquipmentItem } from "@/api/equipment";
import { QuantityStepper } from "@/components/form/QuantityStepper";
import { t } from "@/i18n";
import { money } from "@/utils/money";

const MAX_QUANTITY = 99;

interface OrderItemRowProps {
	item: EquipmentItem;
	quantity: number;
	size: string;
	onQuantityChange: (quantity: number) => void;
	onSizeChange: (size: string) => void;
	onImageClick: () => void;
}

/**
 * One catalog item on an order. Touch screens force a select to 16px and it sizes to its longest
 * option, so the controls sit in a fixed grid: every row gets the same boxes.
 */
export function OrderItemRow({
	item,
	quantity,
	size,
	onQuantityChange,
	onSizeChange,
	onImageClick,
}: Readonly<OrderItemRowProps>) {
	return (
		<div className="flex flex-col gap-2 rounded-lg border border-border p-2 sm:flex-row sm:items-center sm:gap-3">
			<div className="flex min-w-0 flex-1 items-center gap-3">
				{item.imageUrl && (
					<button type="button" onClick={onImageClick} className="shrink-0 cursor-pointer">
						<img
							src={item.imageUrl}
							alt={item.name}
							className="h-12 w-12 rounded object-cover transition hover:opacity-80"
						/>
					</button>
				)}
				<div className="min-w-0">
					<span className="block text-sm font-medium text-on-surface">{item.name}</span>
					<span className="text-xs text-text-light">
						{money(item.price)}
						{item.sport && ` · ${item.sport}`}
					</span>
				</div>
			</div>
			<div className="grid grid-cols-[1fr_auto] items-center gap-2 sm:grid-cols-[7rem_auto]">
				{item.availableSizes && item.availableSizes.length > 0 && (
					<select
						value={size}
						onChange={(e) => onSizeChange(e.target.value)}
						className="w-full rounded border border-border bg-surface px-2 py-1 pointer-coarse:min-h-11 text-base md:text-xs"
						aria-label={t("equipment.stepItems.sizeAriaLabel", { name: item.name })}
					>
						<option value="">{t("equipment.stepItems.sizePlaceholder")}</option>
						{item.availableSizes.map((s) => (
							<option key={s} value={s}>
								{s}
							</option>
						))}
					</select>
				)}
				<div className="col-start-2">
					<QuantityStepper
						label={item.name}
						value={quantity}
						max={MAX_QUANTITY}
						onChange={onQuantityChange}
					/>
				</div>
			</div>
		</div>
	);
}
