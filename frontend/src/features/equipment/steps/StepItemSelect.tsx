import { useState } from "react";
import type { EquipmentItem, OrderItemDto } from "@/api/equipment";
import { NavButtons } from "@/components/form";
import { ImageLightbox } from "@/components/ui/ImageLightbox";
import { t } from "@/i18n";
import { toQuantity } from "@/utils/quantity";

interface StepItemSelectProps {
	kits: Record<string, EquipmentItem[]>;
	kitPrices: Record<string, number>;
	extras: EquipmentItem[];
	selections: OrderItemDto[];
	setSelections: (v: OrderItemDto[]) => void;
	onBack: () => void;
	onNext: () => void;
}

export function StepItemSelect({
	kits,
	kitPrices,
	extras,
	selections,
	setSelections,
	onBack,
	onNext,
}: Readonly<StepItemSelectProps>) {
	const sports = Object.keys(kits);
	const [lightboxImage, setLightboxImage] = useState<{ src: string; alt: string } | null>(null);

	const allItems = [...Object.values(kits).flat(), ...extras];

	// Check if a kit is selected (all items qty=1)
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

	// Toggle entire kit on/off
	function toggleKit(sport: string) {
		const kitItems = kits[sport] ?? [];
		const selected = isKitSelected(sport);
		setSelections(
			selections.map((s) => {
				const isKitItem = kitItems.some((ki) => ki.id === s.itemId);
				if (!isKitItem) return s;
				return selected ? { ...s, quantity: 0, size: null } : { ...s, quantity: 1 };
			}),
		);
	}

	// Proceed validation: at least 1 item selected, all selected sized items have size,
	// and items with a size chosen must have quantity > 0
	const selectedItems = selections.filter((s) => s.quantity > 0);
	const itemsWithSizeButNoQty = selections.some((sel) => {
		const item = allItems.find((i) => i.id === sel.itemId);
		if (item?.availableSizes && item.availableSizes.length > 0) {
			return sel.size !== null && sel.size !== "" && sel.quantity === 0;
		}
		return false;
	});
	const canProceed =
		selectedItems.length > 0 &&
		!itemsWithSizeButNoQty &&
		selectedItems.every((sel) => {
			const item = allItems.find((i) => i.id === sel.itemId);
			if (item?.availableSizes && item.availableSizes.length > 0) {
				return sel.size !== null && sel.size !== "";
			}
			return true;
		});

	// Total: kit price (not sum of items) + extras sum
	const totalPrice = (() => {
		let sum = 0;
		for (const sport of sports) {
			if (isKitSelected(sport)) {
				sum += kitPrices[sport] ?? 0;
			}
		}
		for (const sel of selections) {
			const item = extras.find((i) => i.id === sel.itemId);
			if (item && sel.quantity > 0) {
				sum += item.price * sel.quantity;
			}
		}
		return sum;
	})();

	function handleQuantityChange(itemId: string, quantity: number) {
		setSelections(selections.map((s) => (s.itemId === itemId ? { ...s, quantity } : s)));
	}

	function handleSizeChange(itemId: string, size: string) {
		setSelections(selections.map((s) => (s.itemId === itemId ? { ...s, size: size || null } : s)));
	}

	return (
		<div className="space-y-6">
			<h2 className="font-heading text-2xl font-semibold text-gray-800">
				{t("equipment.stepItems.title")}
			</h2>
			<p className="text-sm text-text-light">{t("equipment.stepItems.subtitle")}</p>

			{/* Kit sections — one toggle per sport, no tabs */}
			{sports.length > 0 && (
				<div className="space-y-6">
					<h3 className="text-sm font-semibold text-gray-700">
						{t("equipment.stepItems.kitsTitle")}
					</h3>
					{sports.map((sport) => {
						const kitPrice = kitPrices[sport];
						const selected = isKitSelected(sport);
						return (
							<div key={sport} className="space-y-3">
								{/* Kit toggle with price */}
								<button
									type="button"
									onClick={() => toggleKit(sport)}
									className={`w-full rounded-lg border-2 px-4 py-3 text-sm font-medium transition-colors cursor-pointer ${
										selected
											? "border-primary bg-primary/10 text-primary"
											: "border-border bg-white text-gray-700 hover:border-primary/50"
									}`}
								>
									<span>
										{selected
											? t("equipment.stepItems.kitDeselect", { sport })
											: t("equipment.stepItems.kitSelect", { sport })}
									</span>
									{kitPrice != null && (
										<span className="ml-2 text-xs font-normal opacity-75">
											({t("common.currency.eur", { amount: kitPrice.toFixed(2) })})
										</span>
									)}
								</button>

								{/* Kit items — size only, no price */}
								{selected && (
									<KitItemGrid
										items={kits[sport] ?? []}
										selections={selections}
										onSizeChange={handleSizeChange}
										onImageClick={(src, alt) => setLightboxImage({ src, alt })}
									/>
								)}
							</div>
						);
					})}
				</div>
			)}

			{/* Extras */}
			{extras.length > 0 && (
				<div className="space-y-3">
					<h3 className="text-sm font-semibold text-gray-700">
						{t("equipment.stepItems.extrasTitle")}
					</h3>
					<ExtraItemGrid
						items={extras}
						selections={selections}
						onQuantityChange={handleQuantityChange}
						onSizeChange={handleSizeChange}
						onImageClick={(src, alt) => setLightboxImage({ src, alt })}
					/>
				</div>
			)}

			{totalPrice > 0 && (
				<div className="text-right text-sm font-semibold text-gray-800">
					{t("equipment.stepItems.totalLabel", { price: totalPrice.toFixed(2) })}
				</div>
			)}

			<NavButtons onBack={onBack} onNext={onNext} canProceed={canProceed} />

			{lightboxImage && (
				<ImageLightbox
					open
					src={lightboxImage.src}
					alt={lightboxImage.alt}
					onClose={() => setLightboxImage(null)}
				/>
			)}
		</div>
	);
}

/** Kit items: no qty input, no price, only size picker. Only shown when kit selected. */
function KitItemGrid({
	items,
	selections,
	onSizeChange,
	onImageClick,
}: Readonly<{
	items: EquipmentItem[];
	selections: OrderItemDto[];
	onSizeChange: (itemId: string, size: string) => void;
	onImageClick: (src: string, alt: string) => void;
}>) {
	return (
		<div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
			{items.map((item) => {
				const sel = selections.find((s) => s.itemId === item.id);
				const size = sel?.size ?? "";
				const hasSizes = item.availableSizes && item.availableSizes.length > 0;
				const needsSize = hasSizes && !size;

				return (
					<div
						key={item.id}
						className={`flex gap-3 rounded-lg border p-3 ${
							needsSize ? "border-amber-300" : "border-border"
						}`}
					>
						{item.imageUrl && (
							<button
								type="button"
								onClick={() => onImageClick(item.imageUrl as string, item.name)}
								className="cursor-pointer flex-shrink-0"
							>
								<img
									src={item.imageUrl}
									alt={item.name}
									className="h-20 w-20 rounded-md object-cover hover:opacity-80 transition"
								/>
							</button>
						)}
						<div className="flex flex-1 flex-col justify-between">
							<span className="text-sm font-medium text-gray-800">{item.name}</span>
							<div className="mt-1 flex items-center gap-2">
								{hasSizes && (
									<select
										value={size}
										onChange={(e) => onSizeChange(item.id, e.target.value)}
										className={`rounded border bg-white px-2 py-1 text-xs ${
											needsSize ? "border-amber-400 bg-amber-50" : "border-border"
										}`}
										aria-label={t("equipment.stepItems.sizeAriaLabel", { name: item.name })}
									>
										<option value="">{t("equipment.stepItems.sizePlaceholder")}</option>
										{item.availableSizes?.map((s) => (
											<option key={s} value={s}>
												{s}
											</option>
										))}
									</select>
								)}
							</div>
						</div>
					</div>
				);
			})}
		</div>
	);
}

/** Extra items: qty input + size picker + price */
function ExtraItemGrid({
	items,
	selections,
	onQuantityChange,
	onSizeChange,
	onImageClick,
}: Readonly<{
	items: EquipmentItem[];
	selections: OrderItemDto[];
	onQuantityChange: (itemId: string, qty: number) => void;
	onSizeChange: (itemId: string, size: string) => void;
	onImageClick: (src: string, alt: string) => void;
}>) {
	return (
		<div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
			{items.map((item) => {
				const sel = selections.find((s) => s.itemId === item.id);
				const qty = sel?.quantity ?? 0;
				const size = sel?.size ?? "";
				const hasSizes = item.availableSizes && item.availableSizes.length > 0;
				const needsSize = hasSizes && qty > 0 && !size;
				const needsQty = hasSizes && qty === 0 && !!size;

				return (
					<div
						key={item.id}
						className={`flex gap-3 rounded-lg border p-3 ${
							needsSize || needsQty ? "border-amber-300" : "border-border"
						}`}
					>
						{item.imageUrl && (
							<button
								type="button"
								onClick={() => onImageClick(item.imageUrl as string, item.name)}
								className="cursor-pointer flex-shrink-0"
							>
								<img
									src={item.imageUrl}
									alt={item.name}
									className="h-20 w-20 rounded-md object-cover hover:opacity-80 transition"
								/>
							</button>
						)}
						<div className="flex flex-1 flex-col justify-between">
							<div>
								<span className="text-sm font-medium text-gray-800">{item.name}</span>
								<div className="text-xs font-medium text-secondary-ink">
									{t("common.currency.eur", { amount: item.price.toFixed(2) })}
								</div>
							</div>
							<div className="mt-1 flex items-center gap-2">
								{hasSizes && (
									<select
										value={size}
										onChange={(e) => onSizeChange(item.id, e.target.value)}
										className={`rounded border bg-white px-2 py-1 text-xs ${
											needsSize ? "border-amber-400 bg-amber-50" : "border-border"
										}`}
										aria-label={t("equipment.stepItems.sizeAriaLabel", { name: item.name })}
									>
										<option value="">{t("equipment.stepItems.sizePlaceholder")}</option>
										{item.availableSizes?.map((s) => (
											<option key={s} value={s}>
												{s}
											</option>
										))}
									</select>
								)}
								<input
									type="number"
									min={0}
									max={10}
									step={1}
									value={qty}
									onChange={(e) => onQuantityChange(item.id, toQuantity(e.target.value, 10))}
									className={`w-14 rounded border bg-white px-2 py-1 text-center text-sm ${
										needsQty ? "border-amber-400 bg-amber-50" : "border-border"
									}`}
									aria-label={t("equipment.stepItems.qtyAriaLabel", { name: item.name })}
								/>
							</div>
						</div>
					</div>
				);
			})}
		</div>
	);
}
