import { useState } from "react";
import type { AthleteKit, EquipmentItem, OrderItemDto } from "@/api/equipment";
import { FormStep, NavButtons, QuantityStepper, useFormStep } from "@/components/form";
import { ImageLightbox } from "@/components/ui/ImageLightbox";
import { t } from "@/i18n";
import { money } from "@/utils/money";
import {
	hasSelection,
	isKitSelected,
	type OrderSelection,
	orderTotal,
	setKitSize,
	sizesComplete,
	toggleKit,
} from "../orderSelection";

interface StepItemSelectProps {
	kits: AthleteKit[];
	extras: EquipmentItem[];
	selection: OrderSelection;
	setSelection: (v: OrderSelection) => void;
	onBack: () => void;
	onNext: () => void;
}

/** Says that the order needs at least one kit or item, once "Continuar" was pressed without one. */
function NothingChosenNotice({ selection }: Readonly<{ selection: OrderSelection }>) {
	const step = useFormStep();
	if (!step?.showErrors || hasSelection(selection)) return null;
	return (
		<p
			role="alert"
			tabIndex={-1}
			data-required-missing="true"
			className="text-body-sm text-status-danger-text"
		>
			{t("equipment.stepItems.nothingChosen")}
		</p>
	);
}

export function StepItemSelect({
	kits,
	extras,
	selection,
	setSelection,
	onBack,
	onNext,
}: Readonly<StepItemSelectProps>) {
	const [lightboxImage, setLightboxImage] = useState<{ src: string; alt: string } | null>(null);

	// A line at quantity 0 is not ordered, so only chosen kits and selected lines need a size.
	const canProceed = hasSelection(selection) && sizesComplete(kits, extras, selection);

	// Total: each chosen kit at its own price + the loose items
	const totalPrice = orderTotal(kits, extras, selection);

	function setExtras(extraLines: OrderItemDto[]) {
		setSelection({ ...selection, extras: extraLines });
	}

	function handleQuantityChange(itemId: string, quantity: number) {
		setExtras(selection.extras.map((s) => (s.itemId === itemId ? { ...s, quantity } : s)));
	}

	function handleExtraSizeChange(itemId: string, size: string) {
		setExtras(
			selection.extras.map((s) => (s.itemId === itemId ? { ...s, size: size || null } : s)),
		);
	}

	return (
		<FormStep title={t("equipment.stepItems.title")} subtitle={t("equipment.stepItems.subtitle")}>
			{/* One toggle per kit of the athlete's activities */}
			{kits.length > 0 && (
				<div className="space-y-6">
					<h3 className="text-sm font-semibold text-on-surface-variant">
						{t("equipment.stepItems.kitsTitle")}
					</h3>
					{kits.map((kit) => {
						const selected = isKitSelected(kit.name, selection);
						return (
							<div key={kit.name} className="space-y-3">
								<button
									type="button"
									onClick={() => setSelection(toggleKit(kit.name, selection))}
									className={`w-full border-2 px-4 py-3 text-sm font-medium transition-colors cursor-pointer ${
										selected
											? "border-primary bg-primary/10 text-primary"
											: "border-outline bg-surface text-on-surface-variant hover:border-primary/50"
									}`}
								>
									<span>
										{selected
											? t("equipment.stepItems.kitDeselect", { name: kit.name })
											: t("equipment.stepItems.kitSelect", { name: kit.name })}
									</span>
									<span className="ml-2 text-xs font-normal opacity-75">({money(kit.price)})</span>
								</button>

								{/* Kit items — size only, no price */}
								{selected && (
									<KitItemGrid
										kitName={kit.name}
										items={kit.items}
										sizes={selection.kits[kit.name] ?? {}}
										quantities={kit.itemQuantities ?? {}}
										onSizeChange={(itemId, size) =>
											setSelection(setKitSize(kit.name, itemId, size, selection))
										}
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
					<h3 className="text-sm font-semibold text-on-surface-variant">
						{t("equipment.stepItems.extrasTitle")}
					</h3>
					<ExtraItemGrid
						items={extras}
						selections={selection.extras}
						onQuantityChange={handleQuantityChange}
						onSizeChange={handleExtraSizeChange}
						onImageClick={(src, alt) => setLightboxImage({ src, alt })}
					/>
				</div>
			)}

			{totalPrice > 0 && (
				<div className="text-right text-sm font-semibold text-on-surface">
					{t("equipment.stepItems.totalLabel", { price: money(totalPrice) })}
				</div>
			)}

			<NothingChosenNotice selection={selection} />

			<NavButtons onBack={onBack} onNext={onNext} canProceed={canProceed} />

			{lightboxImage && (
				<ImageLightbox
					open
					src={lightboxImage.src}
					alt={lightboxImage.alt}
					onClose={() => setLightboxImage(null)}
				/>
			)}
		</FormStep>
	);
}

/** Kit items: no qty input, no price, only size picker. Only shown when kit selected. */
function KitItemGrid({
	kitName,
	items,
	sizes,
	quantities,
	onSizeChange,
	onImageClick,
}: Readonly<{
	kitName: string;
	items: EquipmentItem[];
	sizes: Record<string, string>;
	/** How many of an item one kit holds, by item id; an item not listed counts once. */
	quantities: Record<string, number>;
	onSizeChange: (itemId: string, size: string) => void;
	onImageClick: (src: string, alt: string) => void;
}>) {
	return (
		<div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
			{items.map((item) => {
				const size = sizes[item.id] ?? "";
				const hasSizes = item.availableSizes && item.availableSizes.length > 0;
				const needsSize = hasSizes && !size;

				return (
					<div
						key={item.id}
						className={`flex gap-3 border p-3 ${needsSize ? "border-status-warning-text/50" : "border-outline"}`}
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
									className="h-20 w-20 object-cover hover:opacity-80 transition"
								/>
							</button>
						)}
						<div className="flex min-w-0 flex-1 flex-col justify-between">
							<span className="text-sm font-medium text-on-surface">
								{(quantities[item.id] ?? 1) > 1 && `${quantities[item.id]}× `}
								{item.name}
							</span>
							<div className="mt-1 flex flex-col gap-2 sm:flex-row sm:flex-wrap sm:items-center">
								{hasSizes && (
									<select
										value={size}
										onChange={(e) => onSizeChange(item.id, e.target.value)}
										className={`w-full border bg-surface px-2 py-1 text-xs sm:w-auto ${
											needsSize
												? "border-status-warning-text bg-status-warning-bg"
												: "border-outline"
										}`}
										aria-label={t("equipment.stepItems.kitSizeAriaLabel", {
											item: item.name,
											kit: kitName,
										})}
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

				return (
					<div
						key={item.id}
						className={`flex gap-3 border p-3 ${
							needsSize ? "border-status-warning-text/50" : "border-outline"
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
									className="h-20 w-20 object-cover hover:opacity-80 transition"
								/>
							</button>
						)}
						<div className="flex min-w-0 flex-1 flex-col justify-between">
							<div>
								<span className="text-sm font-medium text-on-surface">{item.name}</span>
								<div className="text-xs font-medium text-secondary-ink">{money(item.price)}</div>
							</div>
							<div className="mt-1 flex flex-col gap-2 sm:flex-row sm:flex-wrap sm:items-center">
								{hasSizes && (
									<select
										value={size}
										onChange={(e) => onSizeChange(item.id, e.target.value)}
										className={`w-full border bg-surface px-2 py-1 text-xs sm:w-auto ${
											needsSize
												? "border-status-warning-text bg-status-warning-bg"
												: "border-outline"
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
								<QuantityStepper
									className="w-full sm:w-auto"
									label={item.name}
									value={qty}
									onChange={(quantity) => onQuantityChange(item.id, quantity)}
								/>
							</div>
						</div>
					</div>
				);
			})}
		</div>
	);
}
