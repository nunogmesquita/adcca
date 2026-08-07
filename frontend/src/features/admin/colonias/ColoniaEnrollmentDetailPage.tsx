import { useCallback, useEffect, useState } from "react";
import { useNavigate, useParams } from "react-router";
import {
	cancelColoniaEnrollment,
	deleteColoniaEnrollment,
	fetchColoniaEnrollment,
	updateColoniaEnrollment,
} from "@/api/adminColonias";
import type { ColoniaEnrollmentResponse } from "@/api/colonias";
import { ConfirmDialog } from "@/components/ui";
import { AdminDetailPage } from "@/features/admin/shared/AdminDetailPage";
import { DetailField } from "@/features/admin/shared/DetailField";
import { DetailSection } from "@/features/admin/shared/DetailSection";
import { t } from "@/i18n";
import { formatDate, formatDateTime } from "@/utils/schoolYear";
import { yesterdayIso } from "@/utils/validation";

export function ColoniaEnrollmentDetailPage() {
	const { id } = useParams<{ id: string }>();
	const navigate = useNavigate();
	const [enrollment, setEnrollment] = useState<ColoniaEnrollmentResponse | null>(null);
	const [loading, setLoading] = useState(true);
	const [error, setError] = useState<string | null>(null);
	const [editing, setEditing] = useState(false);
	const [saving, setSaving] = useState(false);
	const [showCancel, setShowCancel] = useState(false);
	const [showDelete, setShowDelete] = useState(false);

	// Edit form state
	const [editChildName, setEditChildName] = useState("");
	const [editChildBirthDate, setEditChildBirthDate] = useState("");
	const [editSchoolYear, setEditSchoolYear] = useState("");
	const [editObservations, setEditObservations] = useState("");

	const populateEditForm = useCallback((e: ColoniaEnrollmentResponse) => {
		setEditChildName(e.childName);
		setEditChildBirthDate(e.childBirthDate);
		setEditSchoolYear(e.schoolYear ?? "");
		setEditObservations(e.observations ?? "");
	}, []);

	useEffect(() => {
		if (!id) return;
		setLoading(true);
		fetchColoniaEnrollment(id)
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
			const updated = await updateColoniaEnrollment(id, {
				childName: editChildName,
				childBirthDate: editChildBirthDate,
				schoolYear: editSchoolYear || undefined,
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
			const updated = await cancelColoniaEnrollment(id);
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
			await deleteColoniaEnrollment(id);
			navigate("/admin/colonias");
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
				<p className="text-sm text-red-600">Inscrição não encontrada.</p>
			</div>
		);
	}

	const canCancel = enrollment.status !== "CANCELLED";

	return (
		<>
			<AdminDetailPage
				backLabel="Voltar às Colónias"
				onBack={() => navigate("/admin/colonias")}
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
							Cancelar inscrição
						</button>
					) : undefined
				}
				error={error}
			>
				{/* Child section */}
				<DetailSection title="Criança">
					{editing ? (
						<div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
							<div>
								<label htmlFor="editChildName" className="text-xs text-text-light">
									Nome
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
									Data de nascimento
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
							<div>
								<label htmlFor="editSchoolYear" className="text-xs text-text-light">
									Ano escolar
								</label>
								<input
									id="editSchoolYear"
									type="text"
									value={editSchoolYear}
									onChange={(e) => setEditSchoolYear(e.target.value)}
									className="form-input mt-1 w-full"
								/>
							</div>
						</div>
					) : (
						<div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
							<DetailField label="Nome" value={enrollment.childName} />
							<DetailField
								label="Data de nascimento"
								value={formatDate(enrollment.childBirthDate)}
							/>
							<DetailField label="Ano escolar" value={enrollment.schoolYear ?? "—"} />
						</div>
					)}
				</DetailSection>

				{/* Parent section */}
				<DetailSection title="Encarregado de Educação">
					<div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
						<DetailField label="Nome" value={enrollment.parentName} />
						<DetailField label="Email" value={enrollment.parentEmail} />
					</div>
				</DetailSection>

				{/* Payment section */}
				<DetailSection title="Pagamento">
					<div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
						<DetailField label="Edição" value={enrollment.editionName} />
						<DetailField label="Valor" value={`${enrollment.amount.toFixed(2)} €`} />
						<DetailField label="Mês de faturação" value={enrollment.billingMonth} />
						<DetailField label="Estado" value={statusLabel(enrollment.status)} />
						<DetailField label="Data de inscrição" value={formatDateTime(enrollment.createdAt)} />
					</div>
				</DetailSection>

				{/* Observations */}
				{editing && (
					<DetailSection title="Observações">
						<textarea
							value={editObservations}
							onChange={(e) => setEditObservations(e.target.value)}
							className="form-input w-full"
							rows={3}
						/>
					</DetailSection>
				)}
				{!editing && enrollment.observations && (
					<DetailSection title="Observações">
						<p className="text-sm text-gray-800 whitespace-pre-wrap">{enrollment.observations}</p>
					</DetailSection>
				)}
			</AdminDetailPage>

			{showCancel && (
				<ConfirmDialog
					open={showCancel}
					title="Cancelar inscrição"
					message="Tem a certeza que pretende cancelar esta inscrição? Esta ação não pode ser revertida."
					confirmLabel="Cancelar inscrição"
					variant="danger"
					onConfirm={handleCancel}
					onCancel={() => setShowCancel(false)}
				/>
			)}

			{showDelete && (
				<ConfirmDialog
					open={showDelete}
					title="Eliminar inscrição"
					message="Tem a certeza que pretende eliminar permanentemente esta inscrição?"
					confirmLabel="Eliminar"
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
