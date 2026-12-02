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
	type OrderItemResponseDto,
	overrideEquipmentOrderAmount,
	sendEquipmentPickupEmail,
	setEquipmentOrderLinesDelivered,
	updateEquipmentOrderItems,
	updateEquipmentOrderStatus,
} from "@/api/equipment";
import { apiErrorMessage } from "@/api/http";
import { Field } from "@/components/form";
import {
	Alert,
	BackLink,
	Button,
	ConfirmDialog,
	DetailSection,
	EditDialog,
	EmptyState,
	LoadingState,
	useSectionEdit,
} from "@/components/ui";
import { StatusBadge } from "@/components/ui/StatusBadge";
import { statusLabel } from "@/components/ui/status";
import { AdminDetailPage } from "@/features/admin/shared/AdminDetailPage";
import { t } from "@/i18n";
import { formatDateTime, formatMonth } from "@/utils/dateUtils";
import { kitLabel } from "@/utils/kitLabel";
import { money } from "@/utils/money";
import { toQuantity } from "@/utils/quantity";
import { shortName } from "@/utils/shortName";
import { KitLinesEditor } from "./KitLinesEditor";
import {
	athleteKitNames,
	type KitLine,
	kitSizesComplete,
	kitsOnOffer,
	orderedKitLines,
	toKitDtos,
} from "./kitLines";
import { LineDeliveryToggle } from "./LineDeliveryToggle";
import { type PickupLine, PickupLinesDialog } from "./PickupLinesDialog";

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
				<LoadingState />
			</div>
		);
	}

	if (error || !order) {
		return (
			<div className="max-w-4xl">
				<BackLink onClick={() => navigate("/admin/equipamentos")}>
					{t("admin.equipment.backLabel")}
				</BackLink>
				<Alert className="mt-4">{error ?? t("admin.equipment.notFound")}</Alert>
			</div>
		);
	}

	// Once something is handed over, the order can't go back, be cancelled or deleted.
	const hasDeliveries = order.items.some((i) => i.delivered);

	const recipientName = shortName(
		order.athleteName ?? order.coachName ?? order.recipientName ?? "—",
	);

	return (
		<AdminDetailPage
			backLabel={t("admin.equipment.backLabel")}
			onBack={() => navigate("/admin/equipamentos")}
			title={t("admin.equipment.orderTitle", { name: recipientName })}
			subtitle={t("admin.equipment.createdAt", { date: formatDateTime(order.createdAt, "—") })}
			onDelete={hasDeliveries ? undefined : () => setConfirmingDelete(true)}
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
				{/* Phones stack the three rows; from tablet up they share one line. */}
				<div className="flex flex-col gap-3 sm:flex-row sm:flex-wrap sm:items-center sm:gap-4">
					<div className="flex min-w-0 items-center gap-2">
						<span className="shrink-0 text-sm text-text-light">
							{t("admin.equipment.orderLabel")}
						</span>
						<select
							value={order.status}
							onChange={(e) => handleStatusChange(e.target.value)}
							disabled={updating}
							className="min-h-11 min-w-0 flex-1 rounded border border-border bg-surface px-2 py-1 font-medium text-base sm:flex-none md:min-h-9 md:text-sm"
							aria-label={t("admin.equipment.orderLabel")}
						>
							{(["PENDING", "AWAITING", "PARTIALLY_DELIVERED", "COMPLETED", "CANCELLED"] as const)
								.map((value) => [value, statusLabel("equipmentOrder", value)] as const)
								.map(([value, label]) => (
									<option
										key={value}
										value={value}
										// Partly delivered follows the ticked lines; going back needs unticking first.
										disabled={
											value === "PARTIALLY_DELIVERED" || (hasDeliveries && value !== "COMPLETED")
										}
									>
										{label}
									</option>
								))}
						</select>
						{/* The select already says it on a phone, where there is no room for both. */}
						<span className="hidden shrink-0 sm:inline">
							<StatusBadge kind="equipmentOrder" status={order.status} />
						</span>
					</div>
					<div className="flex items-center gap-2">
						<span className="text-sm text-text-light">{t("admin.equipment.paymentLabel")}</span>
						<StatusBadge kind="equipmentPayment" status={order.paymentStatus ?? "NOT_INVOICED"} />
					</div>
					<PickupEmailControl order={order} onUpdate={setOrder} />
				</div>
				{hasDeliveries && order.status !== "COMPLETED" && (
					<p className="mt-2 text-xs text-text-light">{t("admin.equipment.delivery.lockedHint")}</p>
				)}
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
									{order.athleteName ? shortName(order.athleteName) : "—"}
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
									{order.coachName ? shortName(order.coachName) : "—"}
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
									{order.parentName ? shortName(order.parentName) : "—"}
								</Link>
							</dd>
						</div>
					)}
					<div>
						<dt className="text-text-light">{t("admin.equipment.billingMonth")}</dt>
						<dd className="font-medium">{formatMonth(order.billingMonth)}</dd>
					</div>
					<div>
						<dt className="text-text-light">{t("common.total")}</dt>
						<dd className="font-medium">{money(order.totalAmount)}</dd>
					</div>
				</dl>
			</DetailSection>

			<ItemsSection order={order} onUpdate={setOrder} />
			<OverrideSection order={order} onUpdate={setOrder} />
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
	const [choosing, setChoosing] = useState<PickupLine[] | null>(null);

	// Only athlete orders (with a parent) and coach orders can receive an email.
	const emailable = Boolean(order.parentId || order.coachId);

	// The lines still to hand over; with more than one, the admin picks which have arrived.
	const pending: PickupLine[] = order.items.flatMap((item, index) =>
		item.delivered
			? []
			: [
					{
						index,
						label: `${item.quantity > 1 ? `${item.quantity}× ` : ""}${item.name}${item.size ? `, ${item.size}` : ""}`,
					},
				],
	);

	function handleClick() {
		if (pending.length > 1) setChoosing(pending);
		else void handleSend();
	}

	async function handleSend(lineIndexes?: number[]) {
		if (!order.id) return;
		setSending(true);
		setNote(null);
		try {
			const result = await sendEquipmentPickupEmail(order.id, lineIndexes);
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
			setChoosing(null);
		}
	}

	return (
		<div className="flex flex-wrap items-center gap-x-3 gap-y-1">
			<PickupLinesDialog
				open={choosing !== null}
				lines={choosing ?? []}
				loading={sending}
				onConfirm={(indexes) => void handleSend(indexes)}
				onCancel={() => setChoosing(null)}
			/>
			{emailable ? (
				<Button
					size="sm"
					variant="outline"
					onClick={handleClick}
					disabled={sending || pending.length === 0}
				>
					{sending ? t("common.processing") : t("admin.equipment.pickup.send")}
				</Button>
			) : (
				<span className="text-xs text-text-light">{t("admin.equipment.pickup.noEmail")}</span>
			)}
			{order.pickupEmailSentAt && (
				<span className="text-xs text-text-light">
					{t("admin.equipment.pickup.notifiedOn", {
						date: formatDateTime(order.pickupEmailSentAt, "—"),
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

interface ItemsDraft {
	kits: KitLine[];
	items: OrderItemDto[];
}

/** The order's articles; Editar loads the catalogue and opens the kits and articles in a dialog. */
function ItemsSection({
	order,
	onUpdate,
}: Readonly<{
	order: EquipmentOrderResponse;
	onUpdate: (o: EquipmentOrderResponse) => void;
}>) {
	const [draft, setDraft] = useState<ItemsDraft | null>(null);
	// The draft as it was when the dialog opened, to tell whether closing loses changes.
	const [openedKey, setOpenedKey] = useState<string | null>(null);
	const [catalog, setCatalog] = useState<EquipmentItem[]>([]);
	const [kitGroups, setKitGroups] = useState<KitGroupResponse[]>([]);
	const [addItemId, setAddItemId] = useState("");
	const [error, setError] = useState<string | null>(null);

	// The order's lines of a kit belong to the kit; the rest were bought on their own.
	const orderKitNames = new Set(order.kits.map((k) => k.group));
	const isKitLine = (i: { kitGroup: string | null }) =>
		!!i.kitGroup && orderKitNames.has(i.kitGroup);

	async function openEdit() {
		let items = catalog;
		let kits = kitGroups;
		if (catalog.length === 0) {
			try {
				let allowed: string[] | null;
				[items, kits, allowed] = await Promise.all([
					fetchEquipmentItems(),
					fetchKitGroups(),
					athleteKitNames(order.athleteId),
				]);
				// An athlete's order offers only the kits of their activities (and keeps what was ordered).
				kits = kitsOnOffer(
					kits,
					allowed,
					order.kits.map((k) => k.group),
				);
			} catch {
				items = [];
				kits = [];
			}
			setCatalog(items);
			setKitGroups(kits);
		}
		const opened: ItemsDraft = {
			kits: kitLinesOf(order, kits),
			items: order.items
				.filter((i) => !isKitLine(i))
				.map((i) => ({ itemId: i.itemId, quantity: i.quantity, size: i.size })),
		};
		setDraft(opened);
		setOpenedKey(JSON.stringify(opened));
		setAddItemId("");
		setError(null);
	}

	function closeEdit() {
		setDraft(null);
		setOpenedKey(null);
		setError(null);
	}

	function getCatalogItem(itemId: string): EquipmentItem | undefined {
		return catalog.find((c) => c.id === itemId);
	}

	function updateItems(update: (items: OrderItemDto[]) => OrderItemDto[]) {
		setDraft((prev) => (prev ? { ...prev, items: update(prev.items) } : prev));
	}

	function handleAddItem() {
		if (!addItemId || !getCatalogItem(addItemId)) return;
		updateItems((items) =>
			items.some((i) => i.itemId === addItemId)
				? items
				: [...items, { itemId: addItemId, quantity: 1, size: null }],
		);
		setAddItemId("");
	}

	const editItems = draft?.items ?? [];
	const editKits = draft?.kits ?? [];
	const filteredItems = editItems.filter((i) => i.quantity > 0);
	const canSave =
		(filteredItems.length > 0 || orderedKitLines(editKits).length > 0) &&
		kitSizesComplete(editKits, kitGroups, catalog);

	async function handleSave(): Promise<boolean> {
		if (!canSave) return false;
		setError(null);
		try {
			onUpdate(
				await updateEquipmentOrderItems(order.id, {
					kits: toKitDtos(editKits),
					items: filteredItems,
				}),
			);
			return true;
		} catch (err) {
			setError(err instanceof Error ? err.message : t("common.requestError"));
			return false;
		}
	}

	// Available items not yet bought on their own in the order
	const availableItems = catalog.filter(
		(c) => c.active && !editItems.some((ei) => ei.itemId === c.id),
	);

	// Group items by kit/extra
	// Each kit is charged at its price; the other articles are priced on their own.
	const kitItems = order.items.filter(isKitLine);
	const extraItems = order.items.filter((i) => !isKitLine(i));
	const sectionTitle = t("admin.equipment.sectionItems");
	const invoiced = (order.paymentStatus ?? "NOT_INVOICED") !== "NOT_INVOICED";
	const [ticking, setTicking] = useState(false);
	const [tickError, setTickError] = useState<string | null>(null);
	const cancelled = order.status === "CANCELLED";

	async function setDelivered(item: OrderItemResponseDto, delivered: boolean) {
		setTicking(true);
		setTickError(null);
		try {
			onUpdate(
				await setEquipmentOrderLinesDelivered(order.id, [order.items.indexOf(item)], delivered),
			);
		} catch (err) {
			setTickError(apiErrorMessage(err, t("common.requestError")));
		} finally {
			setTicking(false);
		}
	}

	function deliveryCell(item: OrderItemResponseDto) {
		return (
			<td className="py-2 pl-4">
				<LineDeliveryToggle
					name={item.name}
					delivered={item.delivered}
					deliveredOn={item.deliveredOn}
					disabled={ticking || cancelled}
					onChange={(on) => void setDelivered(item, on)}
				/>
			</td>
		);
	}

	return (
		<>
			{/* An invoiced order's items are changed by cancelling and reissuing its invoice. */}
			<DetailSection
				title={sectionTitle}
				count={order.items.length}
				onEdit={invoiced ? undefined : openEdit}
			>
				<div className="overflow-x-auto">
					<table className="w-full text-sm">
						<thead>
							<tr className="border-b border-border text-start text-xs text-text-light uppercase">
								<th className="pb-2 pr-4">{t("admin.equipment.colItem")}</th>
								<th className="pb-2 pr-4">{t("admin.equipment.colSize")}</th>
								<th className="pb-2 pr-4 text-center">{t("admin.equipment.colQty")}</th>
								<th className="pb-2 text-right">{t("admin.equipment.colPrice")}</th>
								<th className="pb-2 pl-4">{t("admin.equipment.delivery.column")}</th>
							</tr>
						</thead>
						<tbody>
							{order.kits.map((kit) => {
								const groupItems = kitItems.filter((i) => i.kitGroup === kit.group);
								return (
									<Fragment key={kit.group}>
										<tr>
											<td
												colSpan={3}
												className="pt-3 pb-1 text-xs font-semibold text-primary uppercase"
											>
												{kitLabel(kit.group)}
												{kit.quantity > 1 && ` × ${kit.quantity}`}
											</td>
											<td className="pt-3 pb-1 text-right text-xs font-semibold whitespace-nowrap">
												{money(kit.price * kit.quantity)}
											</td>
											<td />
										</tr>
										{groupItems.map((item) => (
											<tr key={`${item.itemId}-${item.size}`} className="border-b border-border/50">
												<td className="py-2 pr-4 pl-3 font-medium">{item.name}</td>
												<td className="py-2 pr-4 text-text-light">{item.size ?? "—"}</td>
												<td className="py-2 pr-4 text-center">{item.quantity}</td>
												<td className="py-2 text-right">—</td>
												{deliveryCell(item)}
											</tr>
										))}
									</Fragment>
								);
							})}
							{extraItems.length > 0 && order.kits.length > 0 && (
								<tr>
									<td
										colSpan={5}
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
									<td className="py-2 text-right">{money(item.price * item.quantity)}</td>
									{deliveryCell(item)}
								</tr>
							))}
						</tbody>
						<tfoot>
							<tr>
								<td colSpan={3} className="pt-3 font-semibold">
									{t("common.total")}
								</td>
								<td className="pt-3 text-right font-semibold">{money(order.totalAmount)}</td>
								<td />
							</tr>
						</tfoot>
					</table>
				</div>
				{tickError && <Alert className="mt-3">{tickError}</Alert>}
			</DetailSection>

			<EditDialog
				open={draft !== null}
				title={t("common.editSection", { section: sectionTitle.toLowerCase() })}
				dirty={draft !== null && JSON.stringify(draft) !== openedKey}
				error={error}
				saveDisabled={!canSave}
				maxWidth="max-w-2xl"
				onSave={handleSave}
				onClose={closeEdit}
			>
				<div className="space-y-3">
					{kitGroups.length > 0 && (
						<KitLinesEditor
							kits={kitGroups}
							catalog={catalog}
							lines={editKits}
							onChange={(kits) => setDraft((prev) => (prev ? { ...prev, kits } : prev))}
						/>
					)}
					<div className="overflow-x-auto">
						<table className="w-full text-sm">
							<thead>
								<tr className="border-b border-border text-start text-xs text-text-light uppercase">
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
														onChange={(e) =>
															updateItems((items) =>
																items.map((i) =>
																	i.itemId === item.itemId
																		? { ...i, size: e.target.value || null }
																		: i,
																),
															)
														}
														aria-label={t("admin.equipment.colSize")}
														className="min-h-8 rounded border border-border bg-surface px-2 py-1 pointer-coarse:min-h-11 text-base md:text-xs"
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
													onChange={(e) => {
														const quantity = toQuantity(e.target.value, 99);
														updateItems((items) =>
															items.map((i) => (i.itemId === item.itemId ? { ...i, quantity } : i)),
														);
													}}
													aria-label={t("admin.equipment.colQty")}
													className="w-14 rounded border border-border bg-surface px-2 py-1 text-center text-sm"
												/>
											</td>
											<td className="py-2 text-right">
												<Button
													size="sm"
													variant="ghost"
													onClick={() =>
														updateItems((items) => items.filter((i) => i.itemId !== item.itemId))
													}
													className="text-text-light hover:text-status-danger-text"
												>
													{t("common.remove")}
												</Button>
											</td>
										</tr>
									);
								})}
							</tbody>
						</table>
					</div>

					{availableItems.length > 0 && (
						<div className="flex flex-wrap items-center gap-2 border-t border-border pt-3">
							<select
								value={addItemId}
								onChange={(e) => setAddItemId(e.target.value)}
								aria-label={t("admin.equipment.addItemPlaceholder")}
								className="min-h-8 rounded border border-border bg-surface px-2 py-1 text-xs pointer-coarse:min-h-11"
							>
								<option value="">{t("admin.equipment.addItemPlaceholder")}</option>
								{availableItems.map((item) => (
									<option key={item.id} value={item.id}>
										{item.name} ({money(item.price)})
									</option>
								))}
							</select>
							<Button size="sm" variant="outline" onClick={handleAddItem} disabled={!addItemId}>
								{t("common.add")}
							</Button>
						</div>
					)}
				</div>
			</EditDialog>
		</>
	);
}

/** The amount that replaces the computed total, edited in a dialog; an empty amount removes it. */
function OverrideSection({
	order,
	onUpdate,
}: Readonly<{
	order: EquipmentOrderResponse;
	onUpdate: (o: EquipmentOrderResponse) => void;
}>) {
	const override = useSectionEdit({
		amount: order.overrideAmount != null ? String(order.overrideAmount) : "",
		reason: order.overrideReason ?? "",
	});
	const [error, setError] = useState<string | null>(null);
	const sectionTitle = t("admin.equipment.sectionOverride");

	async function handleSave(): Promise<boolean> {
		if (!override.draft) return false;
		setError(null);
		const amount = override.draft.amount.trim();
		try {
			onUpdate(
				await overrideEquipmentOrderAmount(
					order.id,
					amount ? Number(amount) : null,
					amount ? override.draft.reason.trim() || null : null,
				),
			);
			return true;
		} catch (err) {
			setError(err instanceof Error ? err.message : t("common.requestError"));
			return false;
		}
	}

	return (
		<>
			<DetailSection title={sectionTitle} onEdit={override.open}>
				{order.overrideAmount != null ? (
					<div className="rounded-lg border border-status-warning-text/20 bg-status-warning-bg p-3 text-sm">
						<p className="font-medium text-status-warning-text">
							{t("admin.equipment.overrideActive", { amount: money(order.overrideAmount) })}
						</p>
						{order.overrideReason && (
							<p className="mt-1 text-status-warning-text">
								{t("admin.equipment.overrideReasonLabel")}: {order.overrideReason}
							</p>
						)}
						{order.overrideAmount !== order.totalAmount && (
							<p className="mt-1 text-xs text-status-warning-text">
								{t("admin.equipment.overrideOriginal", { amount: money(order.totalAmount) })}
							</p>
						)}
					</div>
				) : (
					<EmptyState variant="section" message={t("admin.equipment.noOverride")} />
				)}
			</DetailSection>
			<EditDialog
				open={override.isOpen}
				title={t("common.editSection", { section: sectionTitle.toLowerCase() })}
				dirty={override.dirty}
				error={error}
				onSave={handleSave}
				onClose={() => {
					override.close();
					setError(null);
				}}
			>
				{override.draft && (
					<div className="grid grid-cols-1 gap-4">
						<div>
							<Field
								label={t("admin.equipment.overrideAmountLabel")}
								type="number"
								step="0.01"
								min="0"
								placeholder="0.00"
								value={override.draft.amount}
								onChange={(amount) =>
									override.draft && override.setDraft({ ...override.draft, amount })
								}
							/>
							<p className="mt-1 text-xs text-text-light">
								{t("admin.equipment.overrideClearHint")}
							</p>
						</div>
						<Field
							label={t("admin.equipment.overrideReasonInput")}
							value={override.draft.reason}
							placeholder={t("admin.equipment.overrideReasonPlaceholder")}
							onChange={(reason) =>
								override.draft && override.setDraft({ ...override.draft, reason })
							}
						/>
					</div>
				)}
			</EditDialog>
		</>
	);
}
