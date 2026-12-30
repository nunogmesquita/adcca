import { type ReactNode, useState } from "react";
import type { AthleteKit, EquipmentItem, OrderItemDto } from "@/api/equipment";
import { FormStep, NavButtons, QuantityStepper, SizeSelect } from "@/components/form";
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

const GRID = "grid grid-cols-1 gap-3 sm:grid-cols-2";

interface StepItemSelectProps {
	kits: AthleteKit[];
	extras: EquipmentItem[];
	selection: OrderSelection;
	setSelection: (v: OrderSelection) => void;
	onBack: () => void;
	onNext: () => void;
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

	function changeExtra(itemId: string, change: Partial<OrderItemDto>) {
		setSelection({
			...selection,
			extras: selection.extras.map((s) => (s.itemId === itemId ? { ...s, ...change } : s)),
		});
	}

	const showImage = (src: string, alt: string) => setLightboxImage({ src, alt });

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
									<div className={GRID}>
										{kit.items.map((item) => {
											const count = kit.itemQuantities?.[item.id] ?? 1;
											return (
												<ItemCard
													key={item.id}
													item={item}
													heading={
														<span className="text-sm font-medium text-on-surface">
															{count > 1 && `${count}× `}
															{item.name}
														</span>
													}
													ordered
													size={selection.kits[kit.name]?.[item.id] ?? ""}
													sizeLabel={t("equipment.stepItems.kitSizeAriaLabel", {
														item: item.name,
														kit: kit.name,
													})}
													onSizeChange={(size) =>
														setSelection(setKitSize(kit.name, item.id, size, selection))
													}
													onImageClick={showImage}
												/>
											);
										})}
									</div>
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
					<div className={GRID}>
						{extras.map((item) => {
							const line = selection.extras.find((s) => s.itemId === item.id);
							const quantity = line?.quantity ?? 0;
							return (
								<ItemCard
									key={item.id}
									item={item}
									heading={
										<div>
											<span className="text-sm font-medium text-on-surface">{item.name}</span>
											<div className="text-xs font-medium text-secondary-ink">
												{money(item.price)}
											</div>
										</div>
									}
									ordered={quantity > 0}
									size={line?.size ?? ""}
									sizeLabel={t("equipment.stepItems.sizeAriaLabel", { name: item.name })}
									onSizeChange={(size) => changeExtra(item.id, { size: size || null })}
									onImageClick={showImage}
								>
									<QuantityStepper
										className="w-full sm:w-auto"
										label={item.name}
										value={quantity}
										onChange={(next) => changeExtra(item.id, { quantity: next })}
									/>
								</ItemCard>
							);
						})}
					</div>
				</div>
			)}

			{totalPrice > 0 && (
				<div className="text-right text-sm font-semibold text-on-surface">
					{t("equipment.stepItems.totalLabel", { price: money(totalPrice) })}
				</div>
			)}

			<NavButtons
				onBack={onBack}
				onNext={onNext}
				canProceed={canProceed}
				incompleteMessage={
					hasSelection(selection) ? undefined : t("equipment.stepItems.nothingChosen")
				}
			/>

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

interface ItemCardProps {
	readonly item: EquipmentItem;
	/** The article's name and what is said with it. */
	readonly heading: ReactNode;
	/** Whether it is being ordered: only then is a missing size pointed out. */
	readonly ordered: boolean;
	readonly size: string;
	readonly sizeLabel: string;
	readonly onSizeChange: (size: string) => void;
	readonly onImageClick: (src: string, alt: string) => void;
	/** Beside the size: how many, for an article sold on its own. */
	readonly children?: ReactNode;
}

/** An article on offer: its photo, which opens larger, and its size when it comes in several. */
function ItemCard({
	item,
	heading,
	ordered,
	size,
	sizeLabel,
	onSizeChange,
	onImageClick,
	children,
}: ItemCardProps) {
	const { imageUrl, name } = item;
	const sizes = item.availableSizes ?? [];
	const needsSize = ordered && sizes.length > 0 && !size;

	return (
		<div
			className={`flex gap-3 border p-3 ${needsSize ? "border-status-warning-text/50" : "border-outline"}`}
		>
			{imageUrl && (
				<button
					type="button"
					onClick={() => onImageClick(imageUrl, name)}
					className="cursor-pointer flex-shrink-0"
				>
					<img
						src={imageUrl}
						alt={name}
						className="h-20 w-20 object-cover hover:opacity-80 transition"
					/>
				</button>
			)}
			<div className="flex min-w-0 flex-1 flex-col justify-between">
				{heading}
				<div className="mt-1 flex flex-col gap-2 sm:flex-row sm:flex-wrap sm:items-center">
					{sizes.length > 0 && (
						<SizeSelect
							label={sizeLabel}
							sizes={sizes}
							value={size}
							onChange={onSizeChange}
							className={`w-full border bg-surface px-2 py-1 text-xs sm:w-auto ${
								needsSize ? "border-status-warning-text bg-status-warning-bg" : "border-outline"
							}`}
						/>
					)}
					{children}
				</div>
			</div>
		</div>
	);
}
