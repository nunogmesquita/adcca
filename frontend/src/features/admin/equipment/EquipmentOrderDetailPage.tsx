import { Fragment, useEffect, useState } from "react";
import { Link, useNavigate, useParams } from "react-router";
import {
	deleteEquipmentOrder,
	type EquipmentItem,
	type EquipmentOrderResponse,
	fetchEquipmentItems,
	fetchEquipmentOrderById,
	fetchKitGroups,
	type KitGroupResponse,
	type OrderItemDto,
	overrideEquipmentOrderAmount,
	sendEquipmentPickupEmail,
	updateEquipmentOrderItems,
	updateEquipmentOrderStatus,
} from "@/api/equipment";
import { apiErrorMessage } from "@/api/http";
import { BackLink, Badge, Button, ConfirmDialog } from "@/components/ui";
import { AdminDetailPage } from "@/features/admin/shared/AdminDetailPage";
import { DetailSection } from "@/features/admin/shared/DetailSection";
import { t } from "@/i18n";
import { toQuantity } from "@/utils/quantity";
import {
	formatDateTime,
	PAYMENT_STATUS_LABELS,
	paymentVariant,
	STATUS_LABELS,
	statusVariant,
} from "./equipmentOrders.utils";
import { KitLinesEditor } from "./KitLinesEditor";
import { type KitLine, kitSizesComplete, orderedKitLines, toKitDtos } from "./kitLines";

export function EquipmentOrderDetailPage() {
	const { id } = useParams<{ id: string }>();
	const navigate = useNavigate();
	const [order, setOrder] = useState<EquipmentOrderResponse | null>(null);
	const [loading, setLoading] = useState(true);
	const [error, setError] = useState<string | null>(null);
	const [updating, setUpdating] = useState(false);
	const [confirmingDelete, setConfirmingDelete] = useState(false);
	const [deleting, setDeleting] = useState(false);
	const [deleteError, setDeleteError] = useState<string | null>(null);

	useEffect(() => {
		if (!id) return;
		setLoading(true);
		fetchEquipmentOrderById(id)
			.then(setOrder)
			.catch((err) => setError(err.message))
			.finally(() => setLoading(false));
	}, [id]);

	async function handleStatusChange(newStatus: string) {
		if (!id || !order || newStatus === order.status) return;
		setUpdating(true);
		try {
			const updated = await updateEquipmentOrderStatus(id, newStatus);
			setOrder(updated);
		} catch (err) {
			setError(
				err instanceof Error
					? err.message
					: t("common.errorGeneric", { action: t("common.errorActions.updateStatus") }),
			);
		} finally {
			setUpdating(false);
		}
	}

	async function handleDelete() {
		if (!id) return;
		setDeleting(true);
		setDeleteError(null);
		try {
			await deleteEquipmentOrder(id);
			navigate("/admin/equipamentos");
		} catch (err) {
			setDeleteError(err instanceof Error ? err.message : t("common.requestError"));
			setConfirmingDelete(false);
		} finally {
			setDeleting(false);
		}
	}

	if (loading) {
		return (
			<div className="max-w-4xl">
				<p className="text-sm text-text-light">{t("common.loading")}</p>
			</div>
		);
	}

	if (error || !order) {
		return (
			<div className="max-w-4xl">
				<BackLink onClick={() => navigate("/admin/equipamentos")}>
					{t("admin.equipment.backLabel")}
				</BackLink>
				<p className="mt-4 text-sm text-primary">{error ?? t("admin.equipment.notFound")}</p>
			</div>
		);
	}

	const recipientName = order.athleteName ?? order.coachName ?? order.recipientName ?? "—";

	return (
		<AdminDetailPage
			backLabel={t("admin.equipment.backLabel")}
			onBack={() => navigate("/admin/equipamentos")}
			title={t("admin.equipment.orderTitle", { name: recipientName })}
			subtitle={t("admin.equipment.createdAt", { date: formatDateTime(order.createdAt) })}
			onDelete={() => setConfirmingDelete(true)}
			error={deleteError}
		>
			<ConfirmDialog
				open={confirmingDelete}
				title={t("admin.equipment.deleteOrderTitle")}
				message={t("admin.equipment.deleteOrderMessage", { name: recipientName })}
				loading={deleting}
				onConfirm={handleDelete}
				onCancel={() => setConfirmingDelete(false)}
			/>
			{/* Status section with free dropdowns */}
			<DetailSection title={t("admin.equipment.sectionStatus")}>
				<div className="flex flex-wrap items-center gap-4">
					<div className="flex items-center gap-2">
						<span className="text-sm text-text-light">{t("admin.equipment.orderLabel")}</span>
						<select
							value={order.status}
							onChange={(e) => handleStatusChange(e.target.value)}
							disabled={updating}
							className="rounded border border-border px-2 py-1 text-sm font-medium"
							aria-label={t("admin.equipment.orderLabel")}
						>
							{Object.entries(STATUS_LABELS).map(([value, label]) => (
								<option key={value} value={value}>
									{label}
								</option>
							))}
						</select>
						<Badge
							variant={
								statusVariant(order.status) as "primary" | "amber" | "green" | "red" | "gray"
							}
						>
							{STATUS_LABELS[order.status] ?? order.status}
						</Badge>
					</div>
					<div className="flex items-center gap-2">
						<span className="text-sm text-text-light">{t("admin.equipment.paymentLabel")}</span>
						<Badge
							variant={
								paymentVariant(order.paymentStatus) as
									| "primary"
									| "amber"
									| "green"
									| "red"
									| "gray"
							}
						>
							{PAYMENT_STATUS_LABELS[order.paymentStatus ?? "NOT_INVOICED"] ?? "—"}
						</Badge>
					</div>
					<PickupEmailControl order={order} onUpdate={setOrder} />
				</div>
			</DetailSection>

			{/* Info */}
			<DetailSection title={t("admin.equipment.sectionInfo")}>
				<dl className="grid grid-cols-2 gap-4 text-sm">
					{order.athleteId && (
						<div>
							<dt className="text-text-light">{t("admin.equipment.athlete")}</dt>
							<dd className="font-medium">
								<Link
									to={`/admin/atletas/${order.athleteId}`}
									className="text-primary hover:underline"
								>
									{order.athleteName ?? "—"}
								</Link>
							</dd>
						</div>
					)}
					{order.coachId && (
						<div>
							<dt className="text-text-light">{t("admin.equipment.coach")}</dt>
							<dd className="font-medium">
								<Link
									to={`/admin/equipa-tecnica/${order.coachId}`}
									className="text-primary hover:underline"
								>
									{order.coachName ?? "—"}
								</Link>
							</dd>
						</div>
					)}
					{order.recipientName && !order.athleteId && !order.coachId && (
						<div>
							<dt className="text-text-light">{t("admin.equipment.recipient")}</dt>
							<dd className="font-medium">{order.recipientName}</dd>
						</div>
					)}
					{order.parentId && (
						<div>
							<dt className="text-text-light">{t("admin.equipment.parent")}</dt>
							<dd className="font-medium">
								<Link
									to={`/admin/encarregados-educacao/${order.parentId}`}
									className="text-primary hover:underline"
								>
									{order.parentName ?? "—"}
								</Link>
							</dd>
						</div>
					)}
					<div>
						<dt className="text-text-light">{t("admin.equipment.billingMonth")}</dt>
						<dd className="font-medium">{order.billingMonth}</dd>
					</div>
					<div>
						<dt className="text-text-light">{t("common.total")}</dt>
						<dd className="font-medium">
							{t("common.currency.eur", { amount: order.totalAmount.toFixed(2) })}
						</dd>
					</div>
				</dl>
			</DetailSection>

			{/* Items table */}
			<DetailSection title={t("admin.equipment.sectionItems")} count={order.items.length}>
				<EditableItemsSection order={order} onUpdate={setOrder} />
			</DetailSection>

			{/* Override section */}
			<DetailSection title={t("admin.equipment.sectionOverride")}>
				<OverrideSection order={order} onUpdate={setOrder} />
			</DetailSection>
		</AdminDetailPage>
	);
}

function PickupEmailControl({
	order,
	onUpdate,
}: Readonly<{
	order: EquipmentOrderResponse;
	onUpdate: (o: EquipmentOrderResponse) => void;
}>) {
	const [sending, setSending] = useState(false);
	const [note, setNote] = useState<string | null>(null);

	// Only athlete orders (with a parent) and coach orders can receive an email.
	const emailable = Boolean(order.parentId || order.coachId);

	async function handleSend() {
		if (!order.id) return;
		setSending(true);
		setNote(null);
		try {
			const result = await sendEquipmentPickupEmail(order.id);
			if (result.sent > 0) {
				const refreshed = await fetchEquipmentOrderById(order.id);
				onUpdate(refreshed);
				setNote(t("admin.equipment.pickup.sent"));
			} else if (result.skipped > 0) {
				setNote(t("admin.equipment.pickup.noEmail"));
			} else {
				setNote(t("admin.equipment.pickup.failed"));
			}
		} catch (err) {
			setNote(apiErrorMessage(err, t("admin.equipment.pickup.failed")));
		} finally {
			setSending(false);
		}
	}

	return (
		<div className="flex items-center gap-2">
			{emailable ? (
				<Button size="sm" variant="outline" onClick={handleSend} disabled={sending}>
					{sending ? t("common.processing") : t("admin.equipment.pickup.send")}
				</Button>
			) : (
				<span className="text-xs text-text-light">{t("admin.equipment.pickup.noEmail")}</span>
			)}
			{order.pickupEmailSentAt && (
				<span className="text-xs text-text-light">
					{t("admin.equipment.pickup.notifiedOn", {
						date: formatDateTime(order.pickupEmailSentAt),
					})}
				</span>
			)}
			{note && <span className="text-xs text-text-light">{note}</span>}
		</div>
	);
}

/** The kit lines of [order] against the current [kits]: what was ordered, with the sizes chosen. */
function kitLinesOf(order: EquipmentOrderResponse, kits: KitGroupResponse[]): KitLine[] {
	return kits.map((kit) => {
		const ordered = order.kits.find((k) => k.group === kit.name);
		const sizes: Record<string, string> = {};
		for (const item of order.items) {
			if (item.kitGroup === kit.name && item.size) sizes[item.itemId] = item.size;
		}
		return { kitName: kit.name, quantity: ordered?.quantity ?? 0, sizes };
	});
}

function EditableItemsSection({
	order,
	onUpdate,
}: Readonly<{
	order: EquipmentOrderResponse;
	onUpdate: (o: EquipmentOrderResponse) => void;
}>) {
	const [editing, setEditing] = useState(false);
	const [editKits, setEditKits] = useState<KitLine[]>([]);
	const [editItems, setEditItems] = useState<OrderItemDto[]>([]);
	const [catalog, setCatalog] = useState<EquipmentItem[]>([]);
	const [kitGroups, setKitGroups] = useState<KitGroupResponse[]>([]);
	const [loadingCatalog, setLoadingCatalog] = useState(false);
	const [saving, setSaving] = useState(false);
	const [addItemId, setAddItemId] = useState("");

	// The order's lines of a kit belong to the kit; the rest were bought on their own.
	const orderKitNames = new Set(order.kits.map((k) => k.group));
	const isKitLine = (i: { kitGroup: string | null }) =>
		!!i.kitGroup && orderKitNames.has(i.kitGroup);

	function startEdit() {
		setEditItems(
			order.items
				.filter((i) => !isKitLine(i))
				.map((i) => ({ itemId: i.itemId, quantity: i.quantity, size: i.size })),
		);
		setEditing(true);
		if (catalog.length === 0) {
			setLoadingCatalog(true);
			Promise.all([fetchEquipmentItems(), fetchKitGroups()])
				.then(([items, kits]) => {
					setCatalog(items);
					setKitGroups(kits);
					setEditKits(kitLinesOf(order, kits));
				})
				.finally(() => setLoadingCatalog(false));
		}
	}

	function getCatalogItem(itemId: string): EquipmentItem | undefined {
		return catalog.find((c) => c.id === itemId);
	}

	function handleSizeChange(itemId: string, size: string) {
		setEditItems((prev) =>
			prev.map((i) => (i.itemId === itemId ? { ...i, size: size || null } : i)),
		);
	}

	function handleQtyChange(itemId: string, qty: number) {
		setEditItems((prev) => prev.map((i) => (i.itemId === itemId ? { ...i, quantity: qty } : i)));
	}

	function handleRemoveItem(itemId: string) {
		setEditItems((prev) => prev.filter((i) => i.itemId !== itemId));
	}

	function handleAddItem() {
		if (!addItemId) return;
		const catalogItem = getCatalogItem(addItemId);
		if (!catalogItem) return;
		// Don't add duplicates
		if (editItems.some((i) => i.itemId === addItemId)) return;
		setEditItems((prev) => [...prev, { itemId: addItemId, quantity: 1, size: null }]);
		setAddItemId("");
	}

	const filteredItems = editItems.filter((i) => i.quantity > 0);
	const canSave =
		(filteredItems.length > 0 || orderedKitLines(editKits).length > 0) &&
		kitSizesComplete(editKits, kitGroups, catalog);

	async function handleSave() {
		if (!canSave) return;
		setSaving(true);
		try {
			const updated = await updateEquipmentOrderItems(order.id, {
				kits: toKitDtos(editKits),
				items: filteredItems,
			});
			onUpdate(updated);
			setEditing(false);
		} catch {
			// silent
		} finally {
			setSaving(false);
		}
	}

	// Available items not yet bought on their own in the order
	const availableItems = catalog.filter(
		(c) => c.active && !editItems.some((ei) => ei.itemId === c.id),
	);

	if (editing) {
		return (
			<div className="space-y-3">
				{!loadingCatalog && kitGroups.length > 0 && (
					<KitLinesEditor
						kits={kitGroups}
						catalog={catalog}
						lines={editKits}
						onChange={setEditKits}
					/>
				)}
				<table className="w-full text-sm">
					<thead>
						<tr className="border-b border-border text-justify text-xs text-text-light uppercase">
							<th className="pb-2 pr-4">{t("admin.equipment.colItem")}</th>
							<th className="pb-2 pr-4">{t("admin.equipment.colSize")}</th>
							<th className="pb-2 pr-4 text-center">{t("admin.equipment.colQty")}</th>
							<th className="pb-2 text-right" />
						</tr>
					</thead>
					<tbody>
						{editItems.map((item) => {
							const original = order.items.find((i) => i.itemId === item.itemId);
							const catalogItem = getCatalogItem(item.itemId);
							const sizes = catalogItem?.availableSizes ?? [];
							const itemName = original?.name ?? catalogItem?.name ?? item.itemId;

							return (
								<tr key={item.itemId} className="border-b border-border/50">
									<td className="py-2 pr-4 font-medium">{itemName}</td>
									<td className="py-2 pr-4">
										{sizes.length > 0 ? (
											<select
												value={item.size ?? ""}
												onChange={(e) => handleSizeChange(item.itemId, e.target.value)}
												className="rounded border border-border bg-surface px-2 py-1 text-xs"
											>
												<option value="">{t("equipment.stepItems.sizePlaceholder")}</option>
												{sizes.map((s) => (
													<option key={s} value={s}>
														{s}
													</option>
												))}
											</select>
										) : (
											<span className="text-xs text-text-light">—</span>
										)}
									</td>
									<td className="py-2 pr-4 text-center">
										<input
											type="number"
											min={0}
											max={99}
											step={1}
											value={item.quantity}
											onChange={(e) => handleQtyChange(item.itemId, toQuantity(e.target.value, 99))}
											className="w-14 rounded border border-border bg-surface px-2 py-1 text-center text-sm"
										/>
									</td>
									<td className="py-2 text-right">
										<Button
											size="sm"
											variant="ghost"
											onClick={() => handleRemoveItem(item.itemId)}
											className="text-red-500 hover:text-primary"
										>
											{t("common.remove")}
										</Button>
									</td>
								</tr>
							);
						})}
					</tbody>
				</table>

				{/* Add item / kit */}
				{!loadingCatalog && catalog.length > 0 && (
					<div className="flex flex-wrap items-center gap-2 border-t border-border pt-3">
						{availableItems.length > 0 && (
							<>
								<select
									value={addItemId}
									onChange={(e) => setAddItemId(e.target.value)}
									className="rounded border border-border bg-surface px-2 py-1 text-xs"
								>
									<option value="">{t("admin.equipment.addItemPlaceholder")}</option>
									{availableItems.map((item) => (
										<option key={item.id} value={item.id}>
											{item.name} ({t("common.currency.eur", { amount: item.price.toFixed(2) })})
										</option>
									))}
								</select>
								<Button size="sm" variant="outline" onClick={handleAddItem} disabled={!addItemId}>
									{t("common.add")}
								</Button>
							</>
						)}
					</div>
				)}

				<div className="flex justify-end gap-2">
					<Button variant="outline" size="sm" onClick={() => setEditing(false)} disabled={saving}>
						{t("common.cancel")}
					</Button>
					<Button size="sm" onClick={handleSave} disabled={saving || !canSave}>
						{saving ? t("common.saving") : t("common.save")}
					</Button>
				</div>
			</div>
		);
	}

	// Group items by kit/extra
	// Each kit is charged at its price; the other articles are priced on their own.
	const kitItems = order.items.filter(isKitLine);
	const extraItems = order.items.filter((i) => !isKitLine(i));
	const displayKits = order.kits;

	return (
		<div className="space-y-3">
			<div className="overflow-x-auto">
				<table className="w-full text-sm">
					<thead>
						<tr className="border-b border-border text-justify text-xs text-text-light uppercase">
							<th className="pb-2 pr-4">{t("admin.equipment.colItem")}</th>
							<th className="pb-2 pr-4">{t("admin.equipment.colSize")}</th>
							<th className="pb-2 pr-4 text-center">{t("admin.equipment.colQty")}</th>
							<th className="pb-2 text-right">{t("admin.equipment.colPrice")}</th>
						</tr>
					</thead>
					<tbody>
						{displayKits.map((kit) => {
							const groupItems = kitItems.filter((i) => i.kitGroup === kit.group);
							return (
								<Fragment key={kit.group}>
									<tr>
										<td
											colSpan={3}
											className="pt-3 pb-1 text-xs font-semibold text-primary uppercase"
										>
											{t("admin.equipment.kitPrefix", { name: kit.group })}
											{kit.quantity > 1 && ` × ${kit.quantity}`}
										</td>
										<td className="pt-3 pb-1 text-right text-xs font-semibold whitespace-nowrap">
											{t("common.currency.eur", { amount: (kit.price * kit.quantity).toFixed(2) })}
										</td>
									</tr>
									{groupItems.map((item) => (
										<tr key={`${item.itemId}-${item.size}`} className="border-b border-border/50">
											<td className="py-2 pr-4 pl-3 font-medium">{item.name}</td>
											<td className="py-2 pr-4 text-text-light">{item.size ?? "—"}</td>
											<td className="py-2 pr-4 text-center">{item.quantity}</td>
											<td className="py-2 text-right">—</td>
										</tr>
									))}
								</Fragment>
							);
						})}
						{extraItems.length > 0 && displayKits.length > 0 && (
							<tr>
								<td
									colSpan={4}
									className="pt-3 pb-1 text-xs font-semibold text-text-muted uppercase"
								>
									{t("admin.equipment.extrasLabel")}
								</td>
							</tr>
						)}
						{extraItems.map((item) => (
							<tr key={`${item.itemId}-${item.size}`} className="border-b border-border/50">
								<td className="py-2 pr-4 font-medium">{item.name}</td>
								<td className="py-2 pr-4 text-text-light">{item.size ?? "—"}</td>
								<td className="py-2 pr-4 text-center">{item.quantity}</td>
								<td className="py-2 text-right">
									{t("common.currency.eur", { amount: (item.price * item.quantity).toFixed(2) })}
								</td>
							</tr>
						))}
					</tbody>
					<tfoot>
						<tr>
							<td colSpan={3} className="pt-3 font-semibold">
								{t("common.total")}
							</td>
							<td className="pt-3 text-right font-semibold">
								{t("common.currency.eur", { amount: order.totalAmount.toFixed(2) })}
							</td>
						</tr>
					</tfoot>
				</table>
			</div>
			<div className="flex justify-end">
				<Button variant="outline" size="sm" onClick={startEdit}>
					{t("common.edit")}
				</Button>
			</div>
		</div>
	);
}

function OverrideSection({
	order,
	onUpdate,
}: Readonly<{
	order: EquipmentOrderResponse;
	onUpdate: (o: EquipmentOrderResponse) => void;
}>) {
	const [amount, setAmount] = useState(
		order.overrideAmount != null ? String(order.overrideAmount) : "",
	);
	const [reason, setReason] = useState(order.overrideReason ?? "");
	const [saving, setSaving] = useState(false);

	const hasOverride = order.overrideAmount != null;
	const isDirty =
		amount !== (order.overrideAmount != null ? String(order.overrideAmount) : "") ||
		reason !== (order.overrideReason ?? "");

	async function handleSave() {
		setSaving(true);
		try {
			const numAmount = amount.trim() ? Number(amount) : null;
			const updated = await overrideEquipmentOrderAmount(
				order.id,
				numAmount,
				reason.trim() || null,
			);
			onUpdate(updated);
		} catch {
			// silent
		} finally {
			setSaving(false);
		}
	}

	async function handleRemove() {
		setSaving(true);
		try {
			const updated = await overrideEquipmentOrderAmount(order.id, null, null);
			onUpdate(updated);
			setAmount("");
			setReason("");
		} catch {
			// silent
		} finally {
			setSaving(false);
		}
	}

	return (
		<div className="space-y-3">
			{hasOverride && (
				<div className="rounded-lg border border-status-warning-text/20 bg-status-warning-bg p-3 text-sm">
					<p className="font-medium text-status-warning-text">
						{t("admin.equipment.overrideActive", {
							amount: (order.overrideAmount as number).toFixed(2),
						})}
					</p>
					{order.overrideReason && (
						<p className="text-amber-700 mt-1">
							{t("admin.equipment.overrideReasonLabel")}: {order.overrideReason}
						</p>
					)}
					{order.overrideAmount !== order.totalAmount && (
						<p className="text-xs text-amber-600 mt-1">
							{t("admin.equipment.overrideOriginal", {
								amount: order.totalAmount.toFixed(2),
							})}
						</p>
					)}
				</div>
			)}
			<div className="flex items-end gap-3">
				<div className="space-y-1">
					<label htmlFor="override-amount" className="text-xs font-medium text-text-muted">
						{t("admin.equipment.overrideAmountLabel")}
					</label>
					<input
						id="override-amount"
						type="number"
						step="0.01"
						min="0"
						value={amount}
						onChange={(e) => setAmount(e.target.value)}
						placeholder="0.00"
						className="w-32 rounded border border-border bg-surface px-3 py-1.5 text-sm"
					/>
				</div>
				<div className="flex-1 space-y-1">
					<label htmlFor="override-reason" className="text-xs font-medium text-text-muted">
						{t("admin.equipment.overrideReasonInput")}
					</label>
					<input
						id="override-reason"
						type="text"
						value={reason}
						onChange={(e) => setReason(e.target.value)}
						placeholder={t("admin.equipment.overrideReasonPlaceholder")}
						className="w-full rounded border border-border bg-surface px-3 py-1.5 text-sm"
					/>
				</div>
				<Button size="sm" onClick={handleSave} disabled={!isDirty || saving}>
					{saving ? t("common.saving") : t("common.save")}
				</Button>
				{hasOverride && (
					<Button size="sm" variant="ghost" onClick={handleRemove} disabled={saving}>
						{t("common.remove")}
					</Button>
				)}
			</div>
		</div>
	);
}
