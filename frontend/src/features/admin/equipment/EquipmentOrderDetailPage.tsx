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

const STATUS_LABELS: Record<string, string> = {
	PENDING: "Pendente",
	AWAITING: "A Aguardar",
	COMPLETED: "Concluído",
	CANCELLED: "Cancelado",
};

const PAYMENT_STATUS_LABELS: Record<string, string> = {
	NOT_INVOICED: "Não faturado",
	INVOICED: "Faturado",
	PAID: "Pago",
};

function statusVariant(status: string) {
	switch (status) {
		case "PENDING":
			return "amber";
		case "AWAITING":
			return "primary";
		case "COMPLETED":
			return "green";
		case "CANCELLED":
			return "red";
		default:
			return "gray";
	}
}

function paymentVariant(status: string | null) {
	switch (status) {
		case "PAID":
			return "green";
		case "INVOICED":
			return "primary";
		default:
			return "gray";
	}
}

function formatDate(isoString: string | null): string {
	if (!isoString) return "—";
	const date = new Date(isoString);
	return date.toLocaleDateString("pt-PT", {
		day: "2-digit",
		month: "2-digit",
		year: "numeric",
		hour: "2-digit",
		minute: "2-digit",
	});
}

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
			setError(err instanceof Error ? err.message : "Erro ao atualizar estado");
		} finally {
			setUpdating(false);
		}
	}

	if (loading) {
		return (
			<div className="max-w-4xl">
				<p className="text-sm text-text-light">A carregar...</p>
			</div>
		);
	}

	if (error || !order) {
		return (
			<div className="max-w-4xl">
				<Button variant="ghost" onClick={() => navigate("/admin/equipamentos")}>
					← Equipamentos
				</Button>
				<p className="mt-4 text-sm text-red-600">{error ?? "Encomenda não encontrada"}</p>
			</div>
		);
	}

	return (
		<AdminDetailPage
			backLabel="Equipamentos"
			onBack={() => navigate("/admin/equipamentos")}
			title={`Encomenda — ${order.athleteName}`}
			subtitle={`Criada em ${formatDate(order.createdAt)}`}
			extraActions={<StatusActions order={order} onAction={setConfirmAction} />}
		>
			{/* Status badges */}
			<DetailSection title="Estado">
				<div className="flex items-center gap-4">
					<div className="flex items-center gap-2">
						<span className="text-sm text-text-light">Encomenda:</span>
						<Badge
							variant={
								statusVariant(order.status) as "primary" | "amber" | "green" | "red" | "gray"
							}
						>
							{STATUS_LABELS[order.status] ?? order.status}
						</Badge>
					</div>
					<div className="flex items-center gap-2">
						<span className="text-sm text-text-light">Pagamento:</span>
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
			<DetailSection title="Informação">
				<div className="grid grid-cols-2 gap-4 text-sm">
					<div>
						<span className="text-text-light">Atleta</span>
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
						<span className="text-text-light">Encarregado de Educação</span>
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
						<span className="text-text-light">Mês de faturação</span>
						<p className="font-medium">{order.billingMonth}</p>
					</div>
					<div>
						<span className="text-text-light">Total</span>
						<p className="font-medium">{order.totalAmount.toFixed(2)} EUR</p>
					</div>
				</div>
			</DetailSection>

			{/* Items table */}
			<DetailSection title="Artigos" count={order.items.length}>
				<div className="overflow-x-auto">
					<table className="w-full text-sm">
						<thead>
							<tr className="border-b border-border text-left text-xs text-text-light uppercase">
								<th className="pb-2 pr-4">Artigo</th>
								<th className="pb-2 pr-4">Tamanho</th>
								<th className="pb-2 pr-4 text-center">Qtd</th>
								<th className="pb-2 text-right">Preço</th>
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
					loadingText="A atualizar..."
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
								label: "Marcar como Encomendado",
								message: "Confirma que esta encomenda foi feita ao fabricante?",
								variant: "primary",
							})
						}
					>
						Marcar como Encomendado
					</Button>
					<Button
						variant="outline"
						onClick={() =>
							onAction({
								status: "CANCELLED",
								label: "Cancelar Encomenda",
								message:
									"Tem a certeza que pretende cancelar esta encomenda? Esta ação não pode ser revertida.",
								variant: "danger",
							})
						}
					>
						Cancelar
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
								label: "Marcar como Recebido",
								message: "Confirma que esta encomenda foi recebida?",
								variant: "primary",
							})
						}
					>
						Marcar como Recebido
					</Button>
					<Button
						variant="outline"
						onClick={() =>
							onAction({
								status: "CANCELLED",
								label: "Cancelar Encomenda",
								message:
									"Tem a certeza que pretende cancelar esta encomenda? Esta ação não pode ser revertida.",
								variant: "danger",
							})
						}
					>
						Cancelar
					</Button>
				</div>
			);
		default:
			return null;
	}
}
