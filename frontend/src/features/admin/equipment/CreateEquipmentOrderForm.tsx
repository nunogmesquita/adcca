import { useCallback, useEffect, useState } from "react";
import { searchAthletesAdmin } from "@/api/athletes";
import { fetchCoaches } from "@/api/coaches";
import {
	type EquipmentItem,
	fetchEquipmentItems,
	fetchKitGroups,
	type KitGroupResponse,
	type OrderItemDto,
	submitEquipmentOrder,
} from "@/api/equipment";
import { BackLink, Button, PageHeader } from "@/components/ui";
import { Dialog, DialogFooter } from "@/components/ui/Dialog";
import { ImageLightbox } from "@/components/ui/ImageLightbox";
import { Typeahead, type TypeaheadItem } from "@/components/ui/Typeahead";
import { FormError } from "@/features/admin/shared/FormError";
import { t } from "@/i18n";
import { KitLinesEditor } from "./KitLinesEditor";
import {
	emptyKitLines,
	type KitLine,
	kitLinesTotal,
	kitSizesComplete,
	orderedKitLines,
	toKitDtos,
} from "./kitLines";
import { OrderItemRow } from "./OrderItemRow";

type RecipientType = "athlete" | "coach" | "other";

interface CreateEquipmentOrderFormProps {
	onSave: (id: string) => void;
	onCancel: () => void;
}

export function CreateEquipmentOrderForm({
	onSave,
	onCancel,
}: Readonly<CreateEquipmentOrderFormProps>) {
	const [recipientType, setRecipientType] = useState<RecipientType>("athlete");
	const [athleteId, setAthleteId] = useState<string | null>(null);
	const [athleteName, setAthleteName] = useState("");
	const [coachId, setCoachId] = useState<string | null>(null);
	const [recipientName, setRecipientName] = useState("");

	const [items, setItems] = useState<EquipmentItem[]>([]);
	const [kitGroups, setKitGroups] = useState<KitGroupResponse[]>([]);
	const [kitLines, setKitLines] = useState<KitLine[]>([]);
	const [selections, setSelections] = useState<OrderItemDto[]>([]);
	const [loadingItems, setLoadingItems] = useState(true);
	const [coaches, setCoaches] = useState<{ id: string; name: string }[]>([]);

	const [submitting, setSubmitting] = useState(false);
	const [error, setError] = useState<string | null>(null);
	const [showConfirm, setShowConfirm] = useState(false);
	const [lightboxImage, setLightboxImage] = useState<{ src: string; alt: string } | null>(null);

	// Load full catalog
	useEffect(() => {
		Promise.all([fetchEquipmentItems(), fetchKitGroups()])
			.then(([data, kits]) => {
				setItems(data);
				setSelections(data.map((i) => ({ itemId: i.id, quantity: 0, size: null })));
				setKitGroups(kits);
				setKitLines(emptyKitLines(kits));
			})
			.catch(() => setError(t("equipment.errorLoading")))
			.finally(() => setLoadingItems(false));
	}, []);

	// Load coaches
	useEffect(() => {
		fetchCoaches()
			.then((data) => setCoaches(data.map((c) => ({ id: c.id, name: c.name }))))
			.catch(() => {});
	}, []);

	const handleAthleteSearch = useCallback(async (query: string): Promise<TypeaheadItem[]> => {
		const results = await searchAthletesAdmin(query);
		return results.map((a) => ({ id: a.id, label: a.name, sublabel: a.birthDate }));
	}, []);

	function handleAthleteSelect(item: TypeaheadItem) {
		setAthleteId(item.id);
		setAthleteName(item.label);
	}

	function handleQuantityChange(itemId: string, quantity: number) {
		setSelections((prev) => prev.map((s) => (s.itemId === itemId ? { ...s, quantity } : s)));
	}

	function handleSizeChange(itemId: string, size: string) {
		setSelections((prev) =>
			prev.map((s) => (s.itemId === itemId ? { ...s, size: size || null } : s)),
		);
	}

	const selectedItems = selections.filter((s) => s.quantity > 0);

	const hasRecipient =
		(recipientType === "athlete" && !!athleteId) ||
		(recipientType === "coach" && !!coachId) ||
		(recipientType === "other" && recipientName.trim().length > 0);

	const hasLines = selectedItems.length > 0 || orderedKitLines(kitLines).length > 0;
	const canSubmit =
		hasRecipient && hasLines && kitSizesComplete(kitLines, kitGroups, items) && !submitting;

	function getRecipientDisplay(): string {
		if (recipientType === "athlete") return athleteName;
		if (recipientType === "coach") return coaches.find((c) => c.id === coachId)?.name ?? "";
		return recipientName.trim();
	}

	async function handleSubmit() {
		if (!canSubmit) return;
		setSubmitting(true);
		setError(null);
		try {
			const result = await submitEquipmentOrder({
				athleteId: recipientType === "athlete" ? (athleteId ?? undefined) : undefined,
				coachId: recipientType === "coach" ? (coachId ?? undefined) : undefined,
				recipientName: recipientType === "other" ? recipientName.trim() : undefined,
				kits: toKitDtos(kitLines),
				items: selectedItems,
			});
			onSave(result.id);
		} catch (err) {
			setError(err instanceof Error ? err.message : t("equipment.stepSummary.submitError"));
		} finally {
			setSubmitting(false);
		}
	}

	const totalPrice =
		kitLinesTotal(kitLines, kitGroups) +
		selections.reduce((sum, sel) => {
			const item = items.find((i) => i.id === sel.itemId);
			return sum + (item?.price ?? 0) * sel.quantity;
		}, 0);

	return (
		<div className="max-w-3xl">
			{/* Back button */}
			<div className="flex items-center justify-between mb-6">
				<BackLink onClick={onCancel}>{t("admin.equipment.backToList")}</BackLink>
			</div>

			{/* Title */}
			<PageHeader title={t("admin.equipment.createTitle")} className="mb-6" />

			<FormError message={error} />

			<div className="space-y-6">
				{/* Recipient type */}
				<div className="space-y-3">
					<h3 className="text-sm font-semibold text-on-surface-variant">
						{t("admin.equipment.createRecipient")}
					</h3>
					<div className="flex gap-2">
						{(["athlete", "coach", "other"] as const).map((type) => (
							<Button
								key={type}
								variant={recipientType === type ? "primary" : "outline"}
								size="sm"
								onClick={() => {
									setRecipientType(type);
									setAthleteId(null);
									setAthleteName("");
									setCoachId(null);
									setRecipientName("");
								}}
							>
								{t(`admin.equipment.recipientType.${type}`)}
							</Button>
						))}
					</div>

					{/* Recipient input */}
					{recipientType === "athlete" && (
						<div className="space-y-2">
							{athleteName ? (
								<div className="flex items-center gap-2">
									<span className="text-sm font-medium">{athleteName}</span>
									<Button
										variant="ghost"
										size="sm"
										onClick={() => {
											setAthleteId(null);
											setAthleteName("");
										}}
										className="text-red-500 hover:text-primary"
									>
										{t("common.remove")}
									</Button>
								</div>
							) : (
								<Typeahead
									placeholder={t("athleteSearch.placeholder")}
									onSearch={handleAthleteSearch}
									onSelect={handleAthleteSelect}
									noResultsText={t("athleteSearch.noResults")}
									loadingText={t("athleteSearch.loading")}
									minChars={3}
								/>
							)}
						</div>
					)}

					{recipientType === "coach" && (
						<select
							value={coachId ?? ""}
							onChange={(e) => {
								setCoachId(e.target.value || null);
							}}
							className="w-full rounded border border-border bg-surface px-3 py-2 text-sm"
						>
							<option value="">{t("common.select")}</option>
							{coaches.map((c) => (
								<option key={c.id} value={c.id}>
									{c.name}
								</option>
							))}
						</select>
					)}

					{recipientType === "other" && (
						<div className="space-y-1">
							<label
								htmlFor="recipient-name-input"
								className="text-sm font-medium text-on-surface-variant"
							>
								{t("admin.equipment.recipientNameLabel")}
							</label>
							<input
								id="recipient-name-input"
								type="text"
								value={recipientName}
								onChange={(e) => setRecipientName(e.target.value)}
								placeholder={t("admin.equipment.recipientNamePlaceholder")}
								className="w-full rounded border border-border bg-surface px-3 py-2 text-sm"
							/>
						</div>
					)}
				</div>

				{/* Items */}
				<div className="space-y-3">
					<h3 className="text-sm font-semibold text-on-surface-variant">
						{t("admin.equipment.createItems")}
					</h3>
					{loadingItems ? (
						<p className="text-sm text-text-light">{t("common.loading")}</p>
					) : (
						<div className="space-y-2 sm:max-h-96 sm:overflow-y-auto">
							{kitGroups.length > 0 && (
								<>
									<h4 className="text-xs font-semibold text-text-light uppercase">
										{t("admin.equipment.createKits")}
									</h4>
									<KitLinesEditor
										kits={kitGroups}
										catalog={items}
										lines={kitLines}
										onChange={setKitLines}
									/>
									<h4 className="pt-2 text-xs font-semibold text-text-light uppercase">
										{t("admin.equipment.extrasLabel")}
									</h4>
								</>
							)}
							{items.map((item) => {
								const sel = selections.find((s) => s.itemId === item.id);
								return (
									<OrderItemRow
										key={item.id}
										item={item}
										quantity={sel?.quantity ?? 0}
										size={sel?.size ?? ""}
										onQuantityChange={(quantity) => handleQuantityChange(item.id, quantity)}
										onSizeChange={(size) => handleSizeChange(item.id, size)}
										onImageClick={() =>
											setLightboxImage({ src: item.imageUrl as string, alt: item.name })
										}
									/>
								);
							})}
						</div>
					)}

					{totalPrice > 0 && (
						<div className="text-right text-sm font-semibold text-on-surface">
							{t("equipment.stepItems.totalLabel", { price: totalPrice.toFixed(2) })}
						</div>
					)}
				</div>

				{/* Actions */}
				<div className="flex gap-3">
					<Button onClick={() => setShowConfirm(true)} disabled={!canSubmit}>
						{t("admin.equipment.createSubmit")}
					</Button>
					<Button variant="outline" onClick={onCancel}>
						{t("common.cancel")}
					</Button>
				</div>

				{/* Confirm dialog with order summary */}
				<Dialog
					open={showConfirm}
					onClose={() => setShowConfirm(false)}
					title={t("admin.equipment.confirmTitle")}
					maxWidth="max-w-md"
				>
					<div className="space-y-4">
						<div className="text-sm">
							<span className="text-text-light">{t("admin.equipment.createRecipient")}:</span>{" "}
							<span className="font-medium">{getRecipientDisplay()}</span>
						</div>
						<div className="space-y-1">
							<span className="text-sm text-text-light">{t("admin.equipment.createItems")}:</span>
							<ul className="text-sm space-y-1">
								{orderedKitLines(kitLines).map((line) => {
									const kit = kitGroups.find((k) => k.name === line.kitName);
									return (
										<li key={line.kitName} className="flex justify-between">
											<span>
												{t("admin.equipment.kitPrefix", { name: line.kitName })} ×{line.quantity}
											</span>
											<span className="font-medium">
												{t("common.currency.eur", {
													amount: ((kit?.price ?? 0) * line.quantity).toFixed(2),
												})}
											</span>
										</li>
									);
								})}
								{selectedItems.map((sel) => {
									const item = items.find((i) => i.id === sel.itemId);
									if (!item) return null;
									const size = sel.size ? ` (${sel.size})` : "";
									return (
										<li key={sel.itemId} className="flex justify-between">
											<span>
												{item.name}
												{size} ×{sel.quantity}
											</span>
											<span className="font-medium">
												{t("common.currency.eur", {
													amount: (item.price * sel.quantity).toFixed(2),
												})}
											</span>
										</li>
									);
								})}
							</ul>
						</div>
						<div className="flex justify-between border-t border-border pt-2 text-sm font-semibold">
							<span>{t("common.total")}</span>
							<span>{t("common.currency.eur", { amount: totalPrice.toFixed(2) })}</span>
						</div>
					</div>
					<DialogFooter>
						<Button variant="outline" onClick={() => setShowConfirm(false)} disabled={submitting}>
							{t("common.cancel")}
						</Button>
						<Button
							onClick={handleSubmit}
							loading={submitting}
							loadingText={t("common.processing")}
						>
							{t("common.confirm")}
						</Button>
					</DialogFooter>
				</Dialog>

				{lightboxImage && (
					<ImageLightbox
						open
						src={lightboxImage.src}
						alt={lightboxImage.alt}
						onClose={() => setLightboxImage(null)}
					/>
				)}
			</div>
		</div>
	);
}
