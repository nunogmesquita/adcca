import { useCallback, useEffect, useState } from "react";
import { useNavigate, useParams } from "react-router";
import {
	cancelFeriasEnrollment,
	deleteFeriasEnrollment,
	fetchFeriasEnrollment,
	updateFeriasEnrollment,
} from "@/api/adminFeriasDesportivas";
import type { FeriasDesportivasEnrollmentResponse } from "@/api/feriasDesportivas";
import { ConfirmDialog } from "@/components/ui";
import { AdminDetailPage } from "@/features/admin/shared/AdminDetailPage";
import { DetailField } from "@/features/admin/shared/DetailField";
import { DetailSection } from "@/features/admin/shared/DetailSection";
import { t } from "@/i18n";
import { formatDate, formatDateTime } from "@/utils/schoolYear";
import { yesterdayIso } from "@/utils/validation";

export function FeriasEnrollmentDetailPage() {
	const { id } = useParams<{ id: string }>();
	const navigate = useNavigate();
	const [enrollment, setEnrollment] = useState<FeriasDesportivasEnrollmentResponse | null>(null);
	const [loading, setLoading] = useState(true);
	const [error, setError] = useState<string | null>(null);
	const [editing, setEditing] = useState(false);
	const [saving, setSaving] = useState(false);
	const [showCancel, setShowCancel] = useState(false);
	const [showDelete, setShowDelete] = useState(false);

	// Edit form state
	const [editChildName, setEditChildName] = useState("");
	const [editChildBirthDate, setEditChildBirthDate] = useState("");
	const [editIsAdccaAthlete, setEditIsAdccaAthlete] = useState(false);
	const [editObservations, setEditObservations] = useState("");

	const populateEditForm = useCallback((e: FeriasDesportivasEnrollmentResponse) => {
		setEditChildName(e.childName);
		setEditChildBirthDate(e.childBirthDate);
		setEditIsAdccaAthlete(e.isAdccaAthlete);
		setEditObservations(e.observations ?? "");
	}, []);

	useEffect(() => {
		if (!id) return;
		setLoading(true);
		fetchFeriasEnrollment(id)
			.then((data) => {
				setEnrollment(data);
				populateEditForm(data);
			})
			.catch((err) => setError(err.message))
			.finally(() => setLoading(false));
	}, [id, populateEditForm]);

	function handleEdit() {
		if (enrollment) populateEditForm(enrollment);
		setEditing(true);
	}

	function handleCancelEdit() {
		setEditing(false);
		if (enrollment) populateEditForm(enrollment);
	}

	async function handleSave() {
		if (!id) return;
		setSaving(true);
		setError(null);
		try {
			const updated = await updateFeriasEnrollment(id, {
				childName: editChildName,
				childBirthDate: editChildBirthDate,
				isAdccaAthlete: editIsAdccaAthlete,
				observations: editObservations || undefined,
			});
			setEnrollment(updated);
			setEditing(false);
		} catch (err) {
			setError(
				err instanceof Error ? err.message : t("common.errorGeneric", { action: "guardar" }),
			);
		} finally {
			setSaving(false);
		}
	}

	async function handleCancel() {
		if (!id) return;
		try {
			const updated = await cancelFeriasEnrollment(id);
			setEnrollment(updated);
			setShowCancel(false);
		} catch (err) {
			setError(
				err instanceof Error ? err.message : t("common.errorGeneric", { action: "cancelar" }),
			);
		}
	}

	async function handleDelete() {
		if (!id) return;
		try {
			await deleteFeriasEnrollment(id);
			navigate("/admin/ferias-desportivas");
		} catch (err) {
			setError(
				err instanceof Error ? err.message : t("common.errorGeneric", { action: "eliminar" }),
			);
		}
	}

	if (loading) {
		return (
			<div className="max-w-4xl">
				<p className="text-sm text-text-light">{t("common.loading")}</p>
			</div>
		);
	}

	if (!enrollment) {
		return (
			<div className="max-w-4xl">
				<p className="text-sm text-red-600">{t("admin.feriasDesportivas.detail.notFound")}</p>
			</div>
		);
	}

	const canCancel = enrollment.status !== "CANCELLED";

	return (
		<>
			<AdminDetailPage
				backLabel={t("admin.feriasDesportivas.detail.backLabel")}
				onBack={() => navigate("/admin/ferias-desportivas")}
				title={enrollment.childName}
				subtitle={`${enrollment.editionName} · ${statusLabel(enrollment.status)}`}
				editing={editing}
				onEdit={handleEdit}
				onCancelEdit={handleCancelEdit}
				onSave={handleSave}
				onDelete={() => setShowDelete(true)}
				saving={saving}
				extraActions={
					canCancel && !editing ? (
						<button
							type="button"
							onClick={() => setShowCancel(true)}
							className="rounded-lg border border-red-200 px-3 py-1.5 text-xs font-medium text-red-600 hover:bg-red-50 transition cursor-pointer"
						>
							{t("admin.feriasDesportivas.detail.cancelConfirm")}
						</button>
					) : undefined
				}
				error={error}
			>
				{/* Child section */}
				<DetailSection title={t("admin.feriasDesportivas.detail.sectionChild")}>
					{editing ? (
						<div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
							<div>
								<label htmlFor="editChildName" className="text-xs text-text-light">
									{t("admin.feriasDesportivas.detail.childName")}
								</label>
								<input
									id="editChildName"
									type="text"
									value={editChildName}
									onChange={(e) => setEditChildName(e.target.value)}
									className="form-input mt-1 w-full"
								/>
							</div>
							<div>
								<label htmlFor="editChildBirthDate" className="text-xs text-text-light">
									{t("admin.feriasDesportivas.detail.childBirthDate")}
								</label>
								<input
									id="editChildBirthDate"
									type="date"
									value={editChildBirthDate}
									max={yesterdayIso()}
									onChange={(e) => setEditChildBirthDate(e.target.value)}
									className="form-input mt-1 w-full"
								/>
							</div>
							<div className="flex items-center gap-2">
								<input
									type="checkbox"
									id="isAdccaAthlete"
									checked={editIsAdccaAthlete}
									onChange={(e) => setEditIsAdccaAthlete(e.target.checked)}
									className="cursor-pointer"
								/>
								<label htmlFor="isAdccaAthlete" className="text-sm text-gray-800 cursor-pointer">
									{t("admin.feriasDesportivas.detail.isAdccaAthlete")}
								</label>
							</div>
						</div>
					) : (
						<div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
							<DetailField
								label={t("admin.feriasDesportivas.detail.childName")}
								value={enrollment.childName}
							/>
							<DetailField
								label={t("admin.feriasDesportivas.detail.childBirthDate")}
								value={formatDate(enrollment.childBirthDate)}
							/>
							<DetailField
								label={t("admin.feriasDesportivas.detail.isAdccaAthlete")}
								value={enrollment.isAdccaAthlete ? t("common.yes") : t("common.no")}
							/>
						</div>
					)}
				</DetailSection>

				{/* Parent section */}
				<DetailSection title={t("admin.feriasDesportivas.detail.sectionParent")}>
					<div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
						<DetailField
							label={t("admin.feriasDesportivas.detail.parentName")}
							value={enrollment.parentName}
						/>
						<DetailField
							label={t("admin.feriasDesportivas.detail.parentEmail")}
							value={enrollment.parentEmail}
						/>
					</div>
				</DetailSection>

				{/* Edition + Payment */}
				<DetailSection title={t("admin.feriasDesportivas.detail.sectionPayment")}>
					<div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
						<DetailField
							label={t("admin.feriasDesportivas.detail.editionName")}
							value={enrollment.editionName}
						/>
						<DetailField
							label={t("admin.feriasDesportivas.detail.billingMonth")}
							value={enrollment.billingMonth}
						/>
						<DetailField
							label={t("admin.feriasDesportivas.detail.status")}
							value={statusLabel(enrollment.status)}
						/>
						<DetailField
							label={t("admin.feriasDesportivas.detail.totalAmount")}
							value={`${enrollment.totalAmount.toFixed(2)} €`}
						/>
						<DetailField
							label={t("admin.feriasDesportivas.detail.createdAt")}
							value={formatDateTime(enrollment.createdAt)}
						/>
					</div>
				</DetailSection>

				{/* Tiers */}
				<DetailSection
					title={t("admin.feriasDesportivas.detail.sectionTiers")}
					count={enrollment.selectedTiers.length}
				>
					{enrollment.selectedTiers.length > 0 ? (
						<div className="overflow-x-auto">
							<table className="w-full text-sm">
								<thead>
									<tr className="border-b border-border text-left text-xs text-text-light">
										<th className="pb-2 pr-4">{t("admin.feriasDesportivas.detail.tierLabel")}</th>
										<th className="pb-2 pr-4">{t("admin.feriasDesportivas.detail.tierQty")}</th>
										<th className="pb-2 pr-4">{t("admin.feriasDesportivas.detail.tierPrice")}</th>
										<th className="pb-2">{t("admin.feriasDesportivas.detail.tierSubtotal")}</th>
									</tr>
								</thead>
								<tbody>
									{enrollment.selectedTiers.map((tier) => (
										<tr key={tier.tierId} className="border-b border-border/50">
											<td className="py-2 pr-4 text-gray-800">{tier.label}</td>
											<td className="py-2 pr-4">{tier.quantity}</td>
											<td className="py-2 pr-4">{tier.unitPrice.toFixed(2)} €</td>
											<td className="py-2 font-medium">
												{(tier.unitPrice * tier.quantity).toFixed(2)} €
											</td>
										</tr>
									))}
								</tbody>
							</table>
						</div>
					) : (
						<p className="text-sm text-text-light">—</p>
					)}
				</DetailSection>

				{/* Observations */}
				{editing && (
					<DetailSection title={t("admin.feriasDesportivas.detail.observations")}>
						<textarea
							value={editObservations}
							onChange={(e) => setEditObservations(e.target.value)}
							className="form-input w-full"
							rows={3}
						/>
					</DetailSection>
				)}
				{!editing && enrollment.observations && (
					<DetailSection title={t("admin.feriasDesportivas.detail.observations")}>
						<p className="text-sm text-gray-800 whitespace-pre-wrap">{enrollment.observations}</p>
					</DetailSection>
				)}
			</AdminDetailPage>

			{showCancel && (
				<ConfirmDialog
					open={showCancel}
					title={t("admin.feriasDesportivas.detail.cancelTitle")}
					message={t("admin.feriasDesportivas.detail.cancelMessage")}
					confirmLabel={t("admin.feriasDesportivas.detail.cancelConfirm")}
					variant="danger"
					onConfirm={handleCancel}
					onCancel={() => setShowCancel(false)}
				/>
			)}

			{showDelete && (
				<ConfirmDialog
					open={showDelete}
					title={t("admin.feriasDesportivas.detail.deleteTitle")}
					message={t("admin.feriasDesportivas.detail.deleteMessage")}
					confirmLabel={t("admin.feriasDesportivas.detail.deleteConfirm")}
					variant="danger"
					onConfirm={handleDelete}
					onCancel={() => setShowDelete(false)}
				/>
			)}
		</>
	);
}

function statusLabel(status: string): string {
	switch (status) {
		case "PENDING":
			return "Pendente";
		case "INVOICED":
			return "Faturado";
		case "CANCELLED":
			return "Cancelado";
		default:
			return status;
	}
}
