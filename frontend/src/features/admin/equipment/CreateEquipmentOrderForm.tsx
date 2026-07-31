import { useCallback, useEffect, useState } from "react";
import { searchAthletes } from "@/api/client";
import { fetchCoaches } from "@/api/coaches";
import {
	type EquipmentItem,
	fetchEquipmentItems,
	type OrderItemDto,
	submitEquipmentOrder,
} from "@/api/equipment";
import { Button } from "@/components/ui";
import { Typeahead, type TypeaheadItem } from "@/components/ui/Typeahead";
import { t } from "@/i18n";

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
	const [selections, setSelections] = useState<OrderItemDto[]>([]);
	const [loadingItems, setLoadingItems] = useState(true);
	const [coaches, setCoaches] = useState<{ id: string; name: string }[]>([]);

	const [submitting, setSubmitting] = useState(false);
	const [error, setError] = useState<string | null>(null);

	// Load full catalog
	useEffect(() => {
		fetchEquipmentItems()
			.then((data) => {
				setItems(data);
				setSelections(data.map((i) => ({ itemId: i.id, quantity: 0, size: null })));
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
		const results = await searchAthletes(query);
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

	const canSubmit = hasRecipient && selectedItems.length > 0 && !submitting;

	async function handleSubmit() {
		if (!canSubmit) return;
		setSubmitting(true);
		setError(null);
		try {
			const result = await submitEquipmentOrder({
				athleteId: recipientType === "athlete" ? (athleteId ?? undefined) : undefined,
				coachId: recipientType === "coach" ? (coachId ?? undefined) : undefined,
				recipientName: recipientType === "other" ? recipientName.trim() : undefined,
				items: selectedItems,
			});
			onSave(result.id);
		} catch (err) {
			setError(err instanceof Error ? err.message : t("equipment.stepSummary.submitError"));
		} finally {
			setSubmitting(false);
		}
	}

	const totalPrice = selections.reduce((sum, sel) => {
		const item = items.find((i) => i.id === sel.itemId);
		return sum + (item?.price ?? 0) * sel.quantity;
	}, 0);

	return (
		<div className="max-w-3xl space-y-6">
			<div className="flex items-center justify-between">
				<h2 className="font-heading text-xl font-semibold text-gray-800">
					{t("admin.equipment.createTitle")}
				</h2>
				<Button variant="ghost" onClick={onCancel}>
					{t("common.cancel")}
				</Button>
			</div>

			{/* Recipient type */}
			<div className="space-y-3">
				<h3 className="text-sm font-semibold text-gray-700">
					{t("admin.equipment.createRecipient")}
				</h3>
				<div className="flex gap-2">
					{(["athlete", "coach", "other"] as const).map((type) => (
						<button
							key={type}
							type="button"
							onClick={() => {
								setRecipientType(type);
								setAthleteId(null);
								setAthleteName("");
								setCoachId(null);
								setRecipientName("");
							}}
							className={`rounded-lg border px-4 py-2 text-sm font-medium transition-colors ${
								recipientType === type
									? "border-primary bg-primary text-white"
									: "border-border bg-white text-gray-700 hover:border-primary"
							}`}
						>
							{t(`admin.equipment.recipientType.${type}`)}
						</button>
					))}
				</div>

				{/* Recipient input */}
				{recipientType === "athlete" && (
					<div className="space-y-2">
						{athleteName ? (
							<div className="flex items-center gap-2">
								<span className="text-sm font-medium">{athleteName}</span>
								<button
									type="button"
									onClick={() => {
										setAthleteId(null);
										setAthleteName("");
									}}
									className="text-xs text-red-500 hover:underline"
								>
									{t("common.remove")}
								</button>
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
						className="w-full rounded border border-border px-3 py-2 text-sm"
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
						<label htmlFor="recipient-name-input" className="text-sm font-medium text-gray-700">
							{t("admin.equipment.recipientNameLabel")}
						</label>
						<input
							id="recipient-name-input"
							type="text"
							value={recipientName}
							onChange={(e) => setRecipientName(e.target.value)}
							placeholder={t("admin.equipment.recipientNamePlaceholder")}
							className="w-full rounded border border-border px-3 py-2 text-sm"
						/>
					</div>
				)}
			</div>

			{/* Items */}
			<div className="space-y-3">
				<h3 className="text-sm font-semibold text-gray-700">{t("admin.equipment.createItems")}</h3>
				{loadingItems ? (
					<p className="text-sm text-text-light">{t("common.loading")}</p>
				) : (
					<div className="max-h-96 overflow-y-auto space-y-2">
						{items.map((item) => {
							const sel = selections.find((s) => s.itemId === item.id);
							const qty = sel?.quantity ?? 0;
							const size = sel?.size ?? "";
							const hasSizes = item.availableSizes && item.availableSizes.length > 0;

							return (
								<div
									key={item.id}
									className="flex items-center gap-3 rounded-lg border border-border p-2"
								>
									{item.imageUrl && (
										<img
											src={item.imageUrl}
											alt={item.name}
											className="h-12 w-12 rounded object-cover"
										/>
									)}
									<div className="flex-1 min-w-0">
										<span className="text-sm font-medium text-gray-800 truncate block">
											{item.name}
										</span>
										<span className="text-xs text-text-light">
											{item.price.toFixed(2)} EUR
											{item.sport && ` · ${item.sport}`}
										</span>
									</div>
									{hasSizes && (
										<select
											value={size}
											onChange={(e) => handleSizeChange(item.id, e.target.value)}
											className="rounded border border-border bg-white px-2 py-1 text-xs"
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
										max={99}
										value={qty}
										onChange={(e) =>
											handleQuantityChange(item.id, Math.max(0, Number(e.target.value)))
										}
										className="w-14 rounded border border-border bg-white px-2 py-1 text-center text-sm"
										aria-label={t("equipment.stepItems.qtyAriaLabel", { name: item.name })}
									/>
								</div>
							);
						})}
					</div>
				)}

				{totalPrice > 0 && (
					<div className="text-right text-sm font-semibold text-gray-800">
						{t("equipment.stepItems.totalLabel", { price: totalPrice.toFixed(2) })}
					</div>
				)}
			</div>

			{error && <p className="text-sm text-red-600">{error}</p>}

			{/* Actions */}
			<div className="flex items-center justify-end gap-3 border-t border-border pt-4">
				<Button variant="outline" onClick={onCancel}>
					{t("common.cancel")}
				</Button>
				<Button onClick={handleSubmit} disabled={!canSubmit}>
					{submitting ? t("common.processing") : t("admin.equipment.createSubmit")}
				</Button>
			</div>
		</div>
	);
}
