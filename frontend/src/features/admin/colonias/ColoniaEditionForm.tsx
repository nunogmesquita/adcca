import type React from "react";
import { useEffect, useState } from "react";
import { useNavigate, useParams, useSearchParams } from "react-router";
import {
	createColoniaEdition,
	deleteColoniaEdition,
	fetchAdminColoniaEdition,
	updateColoniaEdition,
} from "@/api/adminColonias";
import { fetchSeasons } from "@/api/seasons";
import { Field, FormSection } from "@/components/form";
import { Button, ConfirmDialog } from "@/components/ui";
import { AdminEntityForm } from "@/features/admin/shared/AdminEntityForm";
import { t } from "@/i18n";

export function ColoniaEditionForm() {
	const navigate = useNavigate();
	const { id } = useParams<{ id: string }>();
	const [searchParams] = useSearchParams();
	const isEdit = !!id;

	// Form state
	const [name, setName] = useState("");
	const [season, setSeason] = useState(searchParams.get("season") ?? "");
	const [startDate, setStartDate] = useState("");
	const [endDate, setEndDate] = useState("");
	const [price, setPrice] = useState("");
	const [maxCapacity, setMaxCapacity] = useState("");
	const [observations, setObservations] = useState("");

	const [loading, setLoading] = useState(false);
	const [loadingData, setLoadingData] = useState(isEdit);
	const [error, setError] = useState<string | null>(null);
	const [showDelete, setShowDelete] = useState(false);

	// Auto-resolve active season if not provided via query param
	useEffect(() => {
		if (season || isEdit) return;
		fetchSeasons().then((seasons) => {
			const active = seasons.find((s) => s.active);
			if (active) setSeason(active.name);
		});
	}, [season, isEdit]);

	// Load existing edition for edit mode
	useEffect(() => {
		if (!id) return;
		setLoadingData(true);
		fetchAdminColoniaEdition(id)
			.then((edition) => {
				setName(edition.name);
				setSeason(edition.season);
				setStartDate(edition.startDate);
				setEndDate(edition.endDate);
				setPrice(edition.price.toString());
				setMaxCapacity(edition.maxCapacity?.toString() ?? "");
				setObservations(edition.observations ?? "");
			})
			.catch((err) => setError(err.message))
			.finally(() => setLoadingData(false));
	}, [id]);

	async function handleSubmit(e: React.SyntheticEvent<HTMLFormElement, SubmitEvent>) {
		e.preventDefault();
		setLoading(true);
		setError(null);

		try {
			if (isEdit && id) {
				await updateColoniaEdition(id, {
					name: name.trim(),
					startDate,
					endDate,
					season,
					price: Number(price),
					maxCapacity: maxCapacity ? Number(maxCapacity) : undefined,
					observations: observations || undefined,
				});
			} else {
				await createColoniaEdition({
					name: name.trim(),
					startDate,
					endDate,
					season,
					price: Number(price),
					maxCapacity: maxCapacity ? Number(maxCapacity) : undefined,
					observations: observations || undefined,
				});
			}
			navigate("/admin/colonias");
		} catch (err) {
			setError(
				err instanceof Error
					? err.message
					: t("common.errorGeneric", { action: isEdit ? "guardar" : "criar" }),
			);
		} finally {
			setLoading(false);
		}
	}

	async function handleDelete() {
		if (!id) return;
		try {
			await deleteColoniaEdition(id);
			navigate("/admin/colonias");
		} catch (err) {
			setError(
				err instanceof Error ? err.message : t("common.errorGeneric", { action: "eliminar" }),
			);
		}
	}

	if (loadingData) {
		return (
			<div className="max-w-4xl">
				<p className="text-sm text-text-light">{t("common.loading")}</p>
			</div>
		);
	}

	return (
		<>
			<AdminEntityForm
				title={isEdit ? "Editar Edição" : "Criar Edição"}
				backLabel="Voltar às Colónias"
				onBack={() => navigate("/admin/colonias")}
				onSubmit={handleSubmit}
				submitLabel={isEdit ? "Guardar alterações" : "Criar edição"}
				loading={loading}
				error={error}
			>
				<FormSection title="Detalhes da edição">
					<div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3">
						<Field label="Nome" value={name} onChange={setName} required />
						<Field
							label="Data de início"
							value={startDate}
							type="date"
							onChange={setStartDate}
							required
						/>
						<Field label="Data de fim" value={endDate} type="date" onChange={setEndDate} required />
						<Field label="Preço (€)" value={price} type="number" onChange={setPrice} required />
						<div>
							<Field
								label="Capacidade máxima"
								value={maxCapacity}
								type="number"
								onChange={setMaxCapacity}
							/>
							<p className="mt-1 text-xs text-text-light">Deixar vazio para ilimitado</p>
						</div>
					</div>
					<div className="mt-4">
						<Field label="Observações" value={observations} onChange={setObservations} />
					</div>
				</FormSection>

				{/* Delete button in edit mode */}
				{isEdit && (
					<div className="border-t border-border pt-6">
						<Button variant="danger" onClick={() => setShowDelete(true)}>
							Eliminar edição
						</Button>
						<p className="mt-2 text-xs text-text-light">
							Eliminar a edição remove permanentemente todos os dados associados.
						</p>
					</div>
				)}
			</AdminEntityForm>

			{showDelete && (
				<ConfirmDialog
					open={showDelete}
					title="Eliminar edição"
					message="Tem a certeza que pretende eliminar esta edição? Todas as inscrições associadas serão removidas."
					confirmLabel="Eliminar"
					variant="danger"
					onConfirm={handleDelete}
					onCancel={() => setShowDelete(false)}
				/>
			)}
		</>
	);
}
