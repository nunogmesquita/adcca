import { useState } from "react";
import type { EquipmentItem, OrderItemDto } from "@/api/equipment";
import { NavButtons } from "@/components/form";
import { ImageLightbox } from "@/components/ui/ImageLightbox";
import { t } from "@/i18n";

interface StepItemSelectProps {
	kits: Record<string, EquipmentItem[]>;
	extras: EquipmentItem[];
	selections: OrderItemDto[];
	setSelections: (v: OrderItemDto[]) => void;
	onBack: () => void;
	onNext: () => void;
}

export function StepItemSelect({
	kits,
	extras,
	selections,
	setSelections,
	onBack,
	onNext,
}: Readonly<StepItemSelectProps>) {
	const sports = Object.keys(kits);
	const [activeSport, setActiveSport] = useState<string | null>(sports[0] ?? null);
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
				return { ...s, quantity: selected ? 0 : 1 };
			}),
		);
	}

	// Proceed validation: at least 1 item selected, all selected sized items have size
	const selectedItems = selections.filter((s) => s.quantity > 0);
	const canProceed =
		selectedItems.length > 0 &&
		selectedItems.every((sel) => {
			const item = allItems.find((i) => i.id === sel.itemId);
			if (item?.availableSizes && item.availableSizes.length > 0) {
				return sel.size !== null && sel.size !== "";
			}
			return true;
		});

	const totalPrice = selections.reduce((sum, sel) => {
		const item = allItems.find((i) => i.id === sel.itemId);
		return sum + (item?.price ?? 0) * sel.quantity;
	}, 0);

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

			{/* Sport kit tabs */}
			{sports.length > 0 && (
				<div className="space-y-4">
					<h3 className="text-sm font-semibold text-gray-700">
						{t("equipment.stepItems.kitsTitle")}
					</h3>
					<div className="flex flex-wrap gap-2">
						{sports.map((sport) => (
							<button
								key={sport}
								type="button"
								onClick={() => setActiveSport(activeSport === sport ? null : sport)}
								className={`rounded-full border px-4 py-2 text-sm font-medium transition-colors ${
									activeSport === sport
										? "border-primary bg-primary text-white"
										: "border-border bg-white text-gray-700 hover:border-primary hover:text-primary"
								}`}
							>
								Kit {sport}
							</button>
						))}
					</div>

					{activeSport && kits[activeSport] && (
						<div className="space-y-3">
							{/* Kit toggle button */}
							<button
								type="button"
								onClick={() => toggleKit(activeSport)}
								className={`w-full rounded-lg border-2 px-4 py-3 text-sm font-medium transition-colors ${
									isKitSelected(activeSport)
										? "border-primary bg-primary/10 text-primary"
										: "border-border bg-white text-gray-700 hover:border-primary/50"
								}`}
							>
								{isKitSelected(activeSport)
									? t("equipment.stepItems.kitDeselect", { sport: activeSport })
									: t("equipment.stepItems.kitSelect", { sport: activeSport })}
							</button>

							{/* Kit items — size only, no qty */}
							<KitItemGrid
								items={kits[activeSport]}
								selections={selections}
								onSizeChange={handleSizeChange}
								onImageClick={(src, alt) => setLightboxImage({ src, alt })}
							/>
						</div>
					)}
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

/** Kit items: no qty input, only size picker. Shown dimmed when kit not selected. */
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
				const qty = sel?.quantity ?? 0;
				const size = sel?.size ?? "";
				const hasSizes = item.availableSizes && item.availableSizes.length > 0;
				const needsSize = hasSizes && qty > 0 && !size;
				const isActive = qty > 0;

				return (
					<div
						key={item.id}
						className={`flex gap-3 rounded-lg border p-3 transition-opacity ${
							needsSize ? "border-amber-300" : "border-border"
						} ${!isActive ? "opacity-50" : ""}`}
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
								<div className="text-xs font-medium text-secondary">
									{item.price.toFixed(2)} EUR
								</div>
							</div>
							<div className="mt-1 flex items-center gap-2">
								{hasSizes && isActive && (
									<select
										value={size}
										onChange={(e) => onSizeChange(item.id, e.target.value)}
										className={`rounded border px-2 py-1 text-xs ${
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
								{isActive && (
									<span className="text-xs text-text-light">
										{t("equipment.stepItems.kitQtyFixed")}
									</span>
								)}
							</div>
						</div>
					</div>
				);
			})}
		</div>
	);
}

/** Extra items: qty input + size picker */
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
							<div>
								<span className="text-sm font-medium text-gray-800">{item.name}</span>
								<div className="text-xs font-medium text-secondary">
									{item.price.toFixed(2)} EUR
								</div>
							</div>
							<div className="mt-1 flex items-center gap-2">
								{hasSizes && (
									<select
										value={size}
										onChange={(e) => onSizeChange(item.id, e.target.value)}
										className={`rounded border px-2 py-1 text-xs ${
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
									value={qty}
									onChange={(e) => onQuantityChange(item.id, Math.max(0, Number(e.target.value)))}
									className="w-14 rounded border border-border px-2 py-1 text-center text-sm"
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
