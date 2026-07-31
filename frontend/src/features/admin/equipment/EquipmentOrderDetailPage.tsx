import { useEffect, useState } from "react";
import { Link, useNavigate, useParams } from "react-router-dom";
import {
	type EquipmentOrderResponse,
	type OrderItemDto,
	fetchEquipmentOrderById,
	overrideEquipmentOrderAmount,
	updateEquipmentOrderItems,
	updateEquipmentOrderPaymentStatus,
	updateEquipmentOrderStatus,
} from "@/api/equipment";
import { Badge, Button } from "@/components/ui";
import { AdminDetailPage } from "@/features/admin/shared/AdminDetailPage";
import { DetailSection } from "@/features/admin/shared/DetailSection";
import { t } from "@/i18n";
import {
	formatDateTime,
	PAYMENT_STATUS_LABELS,
	paymentVariant,
	STATUS_LABELS,
	statusVariant,
} from "./equipmentOrders.utils";

export function EquipmentOrderDetailPage() {
	const { id } = useParams<{ id: string }>();
	const navigate = useNavigate();
	const [order, setOrder] = useState<EquipmentOrderResponse | null>(null);
	const [loading, setLoading] = useState(true);
	const [error, setError] = useState<string | null>(null);
	const [updating, setUpdating] = useState(false);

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
					: t("common.errorGeneric", { action: "atualizar estado" }),
			);
		} finally {
			setUpdating(false);
		}
	}

	async function handlePaymentStatusChange(newStatus: string) {
		if (!id || !order || newStatus === order.paymentStatus) return;
		setUpdating(true);
		try {
			const updated = await updateEquipmentOrderPaymentStatus(id, newStatus);
			setOrder(updated);
		} catch (err) {
			setError(
				err instanceof Error
					? err.message
					: t("common.errorGeneric", { action: "atualizar pagamento" }),
			);
		} finally {
			setUpdating(false);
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
				<Button variant="ghost" onClick={() => navigate("/admin/equipamentos")}>
					← {t("admin.equipment.backLabel")}
				</Button>
				<p className="mt-4 text-sm text-red-600">{error ?? t("admin.equipment.notFound")}</p>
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
		>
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
						<select
							value={order.paymentStatus ?? "NOT_INVOICED"}
							onChange={(e) => handlePaymentStatusChange(e.target.value)}
							disabled={updating}
							className="rounded border border-border px-2 py-1 text-sm font-medium"
							aria-label={t("admin.equipment.paymentLabel")}
						>
							{Object.entries(PAYMENT_STATUS_LABELS).map(([value, label]) => (
								<option key={value} value={value}>
									{label}
								</option>
							))}
						</select>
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
				</div>
			</DetailSection>

			{/* Info */}
			<DetailSection title={t("admin.equipment.sectionInfo")}>
				<div className="grid grid-cols-2 gap-4 text-sm">
					{order.athleteId && (
						<div>
							<span className="text-text-light">{t("admin.equipment.athlete")}</span>
							<p className="font-medium">
								<Link
									to={`/admin/atletas/${order.athleteId}`}
									className="text-primary hover:underline"
								>
									{order.athleteName ?? "—"}
								</Link>
							</p>
						</div>
					)}
					{order.coachId && (
						<div>
							<span className="text-text-light">{t("admin.equipment.coach")}</span>
							<p className="font-medium">
								<Link
									to={`/admin/equipa-tecnica/${order.coachId}`}
									className="text-primary hover:underline"
								>
									{order.coachName ?? "—"}
								</Link>
							</p>
						</div>
					)}
					{order.recipientName && !order.athleteId && !order.coachId && (
						<div>
							<span className="text-text-light">{t("admin.equipment.recipient")}</span>
							<p className="font-medium">{order.recipientName}</p>
						</div>
					)}
					{order.parentId && (
						<div>
							<span className="text-text-light">{t("admin.equipment.parent")}</span>
							<p className="font-medium">
								<Link
									to={`/admin/encarregados-educacao/${order.parentId}`}
									className="text-primary hover:underline"
								>
									{order.parentName ?? "—"}
								</Link>
							</p>
						</div>
					)}
					<div>
						<span className="text-text-light">{t("admin.equipment.billingMonth")}</span>
						<p className="font-medium">{order.billingMonth}</p>
					</div>
					<div>
						<span className="text-text-light">Total</span>
						<p className="font-medium">{order.totalAmount.toFixed(2)} EUR</p>
					</div>
				</div>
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

function EditableItemsSection({
	order,
	onUpdate,
}: Readonly<{
	order: EquipmentOrderResponse;
	onUpdate: (o: EquipmentOrderResponse) => void;
}>) {
	const [editing, setEditing] = useState(false);
	const [editItems, setEditItems] = useState<OrderItemDto[]>([]);
	const [saving, setSaving] = useState(false);

	function startEdit() {
		setEditItems(
			order.items.map((i) => ({ itemId: i.itemId, quantity: i.quantity, size: i.size })),
		);
		setEditing(true);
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

	async function handleSave() {
		const filtered = editItems.filter((i) => i.quantity > 0);
		if (filtered.length === 0) return;
		setSaving(true);
		try {
			const updated = await updateEquipmentOrderItems(order.id, filtered);
			onUpdate(updated);
			setEditing(false);
		} catch {
			// silent
		} finally {
			setSaving(false);
		}
	}

	if (editing) {
		return (
			<div className="space-y-3">
				<table className="w-full text-sm">
					<thead>
						<tr className="border-b border-border text-left text-xs text-text-light uppercase">
							<th className="pb-2 pr-4">{t("admin.equipment.colItem")}</th>
							<th className="pb-2 pr-4">{t("admin.equipment.colSize")}</th>
							<th className="pb-2 pr-4 text-center">{t("admin.equipment.colQty")}</th>
							<th className="pb-2 text-right" />
						</tr>
					</thead>
					<tbody>
						{editItems.map((item) => {
							const original = order.items.find((i) => i.itemId === item.itemId);
							const isKit = original?.isKitItem ?? false;
							return (
								<tr key={item.itemId} className="border-b border-border/50">
									<td className="py-2 pr-4 font-medium">{original?.name ?? item.itemId}</td>
									<td className="py-2 pr-4">
										<input
											type="text"
											value={item.size ?? ""}
											onChange={(e) => handleSizeChange(item.itemId, e.target.value)}
											className="w-20 rounded border border-border bg-white px-2 py-1 text-xs"
											placeholder="—"
										/>
									</td>
									<td className="py-2 pr-4 text-center">
										{isKit ? (
											<span className="text-xs text-text-light">1</span>
										) : (
											<input
												type="number"
												min={0}
												max={99}
												value={item.quantity}
												onChange={(e) =>
													handleQtyChange(item.itemId, Math.max(0, Number(e.target.value)))
												}
												className="w-14 rounded border border-border bg-white px-2 py-1 text-center text-sm"
											/>
										)}
									</td>
									<td className="py-2 text-right">
										<Button
											size="sm"
											variant="ghost"
											onClick={() => handleRemoveItem(item.itemId)}
											className="text-red-500 hover:text-red-600"
										>
											{t("common.remove")}
										</Button>
									</td>
								</tr>
							);
						})}
					</tbody>
				</table>
				<div className="flex justify-end gap-2">
					<Button
						variant="outline"
						size="sm"
						onClick={() => setEditing(false)}
						disabled={saving}
					>
						{t("common.cancel")}
					</Button>
					<Button size="sm" onClick={handleSave} disabled={saving}>
						{saving ? t("common.saving") : t("common.save")}
					</Button>
				</div>
			</div>
		);
	}

	// Group items by kit/extra
	const kitItems = order.items.filter((i) => i.isKitItem);
	const extraItems = order.items.filter((i) => !i.isKitItem);
	const kitGroups = [...new Set(kitItems.map((i) => i.kitGroup ?? "Kit"))];

	return (
		<div className="space-y-3">
			<div className="overflow-x-auto">
				<table className="w-full text-sm">
					<thead>
						<tr className="border-b border-border text-left text-xs text-text-light uppercase">
							<th className="pb-2 pr-4">{t("admin.equipment.colItem")}</th>
							<th className="pb-2 pr-4">{t("admin.equipment.colSize")}</th>
							<th className="pb-2 pr-4 text-center">{t("admin.equipment.colQty")}</th>
							<th className="pb-2 text-right">{t("admin.equipment.colPrice")}</th>
						</tr>
					</thead>
					<tbody>
						{kitGroups.map((group) => {
							const groupItems = kitItems.filter((i) => (i.kitGroup ?? "Kit") === group);
							return (
								<>
									<tr key={`header-${group}`}>
										<td
											colSpan={4}
											className="pt-3 pb-1 text-xs font-semibold text-primary uppercase"
										>
											Kit {group}
										</td>
									</tr>
									{groupItems.map((item) => (
										<tr
											key={`${item.itemId}-${item.size}`}
											className="border-b border-border/50"
										>
											<td className="py-2 pr-4 pl-3 font-medium">{item.name}</td>
											<td className="py-2 pr-4 text-text-light">{item.size ?? "—"}</td>
											<td className="py-2 pr-4 text-center">{item.quantity}</td>
											<td className="py-2 text-right">—</td>
										</tr>
									))}
								</>
							);
						})}
						{extraItems.length > 0 && kitGroups.length > 0 && (
							<tr>
								<td
									colSpan={4}
									className="pt-3 pb-1 text-xs font-semibold text-gray-600 uppercase"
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
									{(item.price * item.quantity).toFixed(2)} EUR
								</td>
							</tr>
						))}
					</tbody>
					<tfoot>
						<tr>
							<td colSpan={3} className="pt-3 font-semibold">
								Total
							</td>
							<td className="pt-3 text-right font-semibold">
								{order.totalAmount.toFixed(2)} EUR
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
				<div className="rounded-lg border border-amber-200 bg-amber-50 p-3 text-sm">
					<p className="font-medium text-amber-800">
						{t("admin.equipment.overrideActive", {
							amount: order.overrideAmount!.toFixed(2),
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
					<label htmlFor="override-amount" className="text-xs font-medium text-gray-600">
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
						className="w-32 rounded border border-border bg-white px-3 py-1.5 text-sm"
					/>
				</div>
				<div className="flex-1 space-y-1">
					<label htmlFor="override-reason" className="text-xs font-medium text-gray-600">
						{t("admin.equipment.overrideReasonInput")}
					</label>
					<input
						id="override-reason"
						type="text"
						value={reason}
						onChange={(e) => setReason(e.target.value)}
						placeholder={t("admin.equipment.overrideReasonPlaceholder")}
						className="w-full rounded border border-border bg-white px-3 py-1.5 text-sm"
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
