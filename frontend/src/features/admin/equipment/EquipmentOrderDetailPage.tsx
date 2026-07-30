import { useEffect, useState } from "react";
import { Link, useNavigate, useParams } from "react-router-dom";
import {
	type EquipmentOrderResponse,
	fetchEquipmentOrderById,
	updateEquipmentOrderStatus,
} from "@/api/equipment";
import { Badge, Button, ConfirmDialog } from "@/components/ui";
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
	const [confirmAction, setConfirmAction] = useState<{
		status: string;
		label: string;
		message: string;
		variant: "primary" | "danger";
	} | null>(null);
	const [updating, setUpdating] = useState(false);

	useEffect(() => {
		if (!id) return;
		setLoading(true);
		fetchEquipmentOrderById(id)
			.then(setOrder)
			.catch((err) => setError(err.message))
			.finally(() => setLoading(false));
	}, [id]);

	async function handleStatusUpdate() {
		if (!confirmAction || !id) return;
		setUpdating(true);
		try {
			const updated = await updateEquipmentOrderStatus(id, confirmAction.status);
			setOrder(updated);
			setConfirmAction(null);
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

	return (
		<AdminDetailPage
			backLabel={t("admin.equipment.backLabel")}
			onBack={() => navigate("/admin/equipamentos")}
			title={t("admin.equipment.orderTitle", { name: order.athleteName })}
			subtitle={t("admin.equipment.createdAt", { date: formatDateTime(order.createdAt) })}
			extraActions={<StatusActions order={order} onAction={setConfirmAction} />}
		>
			{/* Status badges */}
			<DetailSection title={t("admin.equipment.sectionStatus")}>
				<div className="flex items-center gap-4">
					<div className="flex items-center gap-2">
						<span className="text-sm text-text-light">{t("admin.equipment.orderLabel")}</span>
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
				</div>
			</DetailSection>

			{/* Info */}
			<DetailSection title={t("admin.equipment.sectionInfo")}>
				<div className="grid grid-cols-2 gap-4 text-sm">
					<div>
						<span className="text-text-light">{t("admin.equipment.athlete")}</span>
						<p className="font-medium">
							<Link
								to={`/admin/atletas/${order.athleteId}`}
								className="text-primary hover:underline"
							>
								{order.athleteName}
							</Link>
						</p>
					</div>
					<div>
						<span className="text-text-light">{t("admin.equipment.parent")}</span>
						<p className="font-medium">
							<Link
								to={`/admin/encarregados-educacao/${order.parentId}`}
								className="text-primary hover:underline"
							>
								{order.parentName}
							</Link>
						</p>
					</div>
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
							{order.items.map((item) => (
								<tr key={`${item.itemId}-${item.size}`} className="border-b border-border/50">
									<td className="py-2 pr-4 font-medium">{item.name}</td>
									<td className="py-2 pr-4 text-text-light">{item.size ?? "—"}</td>
									<td className="py-2 pr-4 text-center">{item.quantity}</td>
									<td className="py-2 text-right">{(item.price * item.quantity).toFixed(2)} EUR</td>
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
			</DetailSection>

			{/* Confirm dialog */}
			{confirmAction && (
				<ConfirmDialog
					open
					title={confirmAction.label}
					message={confirmAction.message}
					confirmLabel={confirmAction.label}
					variant={confirmAction.variant}
					loading={updating}
					loadingText={t("admin.equipment.updating")}
					onConfirm={handleStatusUpdate}
					onCancel={() => setConfirmAction(null)}
				/>
			)}
		</AdminDetailPage>
	);
}

function StatusActions({
	order,
	onAction,
}: Readonly<{
	order: EquipmentOrderResponse;
	onAction: (action: {
		status: string;
		label: string;
		message: string;
		variant: "primary" | "danger";
	}) => void;
}>) {
	switch (order.status) {
		case "PENDING":
			return (
				<div className="flex gap-2">
					<Button
						onClick={() =>
							onAction({
								status: "AWAITING",
								label: t("admin.equipment.markOrdered"),
								message: t("admin.equipment.markOrderedConfirm"),
								variant: "primary",
							})
						}
					>
						{t("admin.equipment.markOrdered")}
					</Button>
					<Button
						variant="outline"
						onClick={() =>
							onAction({
								status: "CANCELLED",
								label: t("admin.equipment.cancelOrder"),
								message: t("admin.equipment.cancelOrderConfirm"),
								variant: "danger",
							})
						}
					>
						{t("common.cancel")}
					</Button>
				</div>
			);
		case "AWAITING":
			return (
				<div className="flex gap-2">
					<Button
						onClick={() =>
							onAction({
								status: "COMPLETED",
								label: t("admin.equipment.markReceived"),
								message: t("admin.equipment.markReceivedConfirm"),
								variant: "primary",
							})
						}
					>
						{t("admin.equipment.markReceived")}
					</Button>
					<Button
						variant="outline"
						onClick={() =>
							onAction({
								status: "CANCELLED",
								label: t("admin.equipment.cancelOrder"),
								message: t("admin.equipment.cancelOrderConfirm"),
								variant: "danger",
							})
						}
					>
						{t("common.cancel")}
					</Button>
				</div>
			);
		default:
			return null;
	}
}
