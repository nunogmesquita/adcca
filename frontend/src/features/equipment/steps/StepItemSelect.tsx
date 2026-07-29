import type { EquipmentItem, OrderItemDto } from "@/api/equipment";
import { NavButtons } from "../components/NavButtons";
import { equipmentTexts as t } from "../equipment.texts";

interface StepItemSelectProps {
	items: EquipmentItem[];
	selections: OrderItemDto[];
	setSelections: (v: OrderItemDto[]) => void;
	onBack: () => void;
	onNext: () => void;
}

export function StepItemSelect({
	items,
	selections,
	setSelections,
	onBack,
	onNext,
}: Readonly<StepItemSelectProps>) {
	const kitItems = items.filter((i) => i.isKitItem);
	const extraItems = items.filter((i) => !i.isKitItem);
	const canProceed = selections.some((s) => s.quantity > 0);

	const totalPrice = selections.reduce((sum, sel) => {
		const item = items.find((i) => i.id === sel.itemId);
		return sum + (item?.price ?? 0) * sel.quantity;
	}, 0);

	function handleQuantityChange(itemId: string, quantity: number) {
		setSelections(selections.map((s) => (s.itemId === itemId ? { ...s, quantity } : s)));
	}

	return (
		<div className="space-y-5">
			<h2 className="font-heading text-2xl font-semibold text-gray-800">{t.stepItems.title}</h2>
			<p className="text-sm text-text-light">{t.stepItems.subtitle}</p>

			{kitItems.length > 0 && (
				<ItemSection
					title={t.stepItems.kitsTitle}
					items={kitItems}
					selections={selections}
					onChange={handleQuantityChange}
				/>
			)}

			{extraItems.length > 0 && (
				<ItemSection
					title={t.stepItems.extrasTitle}
					items={extraItems}
					selections={selections}
					onChange={handleQuantityChange}
				/>
			)}

			{totalPrice > 0 && (
				<div className="text-right text-sm font-semibold text-gray-800">
					Total: {totalPrice.toFixed(2)} EUR
				</div>
			)}

			<NavButtons onBack={onBack} onNext={onNext} canProceed={canProceed} />
		</div>
	);
}

function ItemSection({
	title,
	items,
	selections,
	onChange,
}: Readonly<{
	title: string;
	items: EquipmentItem[];
	selections: OrderItemDto[];
	onChange: (itemId: string, qty: number) => void;
}>) {
	return (
		<div className="space-y-2">
			<h3 className="text-sm font-semibold text-gray-700">{title}</h3>
			{items.map((item) => {
				const sel = selections.find((s) => s.itemId === item.id);
				return (
					<div
						key={item.id}
						className="flex items-center justify-between rounded border border-border p-3"
					>
						<div>
							<span className="text-sm text-gray-800">{item.name}</span>
							{item.sport && <span className="ml-2 text-xs text-text-light">({item.sport})</span>}
							<span className="ml-2 text-xs font-medium text-secondary">
								{item.price.toFixed(2)} EUR
							</span>
						</div>
						<input
							type="number"
							min={0}
							max={10}
							value={sel?.quantity ?? 0}
							onChange={(e) => onChange(item.id, Math.max(0, Number(e.target.value)))}
							className="w-16 rounded border border-border px-2 py-1 text-center text-sm"
						/>
					</div>
				);
			})}
		</div>
	);
}
