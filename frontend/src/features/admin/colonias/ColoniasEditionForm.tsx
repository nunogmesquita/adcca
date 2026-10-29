import type React from "react";
import { useEffect, useState } from "react";
import { useNavigate, useParams, useSearchParams } from "react-router";
import {
	createColoniasEdition,
	deleteColoniasEdition,
	fetchAdminColoniasEdition,
	updateColoniasEdition,
} from "@/api/adminColonias";
import { fetchSeasons } from "@/api/seasons";
import { CheckboxField, Field, FormSection } from "@/components/form";
import { Button, ConfirmDialog } from "@/components/ui";
import { AdminEntityForm } from "@/features/admin/shared/AdminEntityForm";
import { t } from "@/i18n";

export function ColoniasEditionForm() {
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
	const [waitlistEnabled, setWaitlistEnabled] = useState(false);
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
		fetchAdminColoniasEdition(id)
			.then((edition) => {
				setName(edition.name);
				setSeason(edition.season);
				setStartDate(edition.startDate);
				setEndDate(edition.endDate);
				setPrice(edition.price.toString());
				setMaxCapacity(edition.maxCapacity?.toString() ?? "");
				setWaitlistEnabled(edition.waitlistEnabled ?? false);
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
				await updateColoniasEdition(id, {
					name: name.trim(),
					startDate,
					endDate,
					season,
					price: Number(price),
					maxCapacity: maxCapacity ? Number(maxCapacity) : undefined,
					waitlistEnabled,
					observations: observations || undefined,
				});
			} else {
				await createColoniasEdition({
					name: name.trim(),
					startDate,
					endDate,
					season,
					price: Number(price),
					maxCapacity: maxCapacity ? Number(maxCapacity) : undefined,
					waitlistEnabled,
					observations: observations || undefined,
				});
			}
			navigate("/admin/colonias");
		} catch (err) {
			setError(
				err instanceof Error
					? err.message
					: t("common.errorGeneric", {
							action: isEdit ? t("common.errorActions.save") : t("common.errorActions.create"),
						}),
			);
		} finally {
			setLoading(false);
		}
	}

	async function handleDelete() {
		if (!id) return;
		try {
			await deleteColoniasEdition(id);
			navigate("/admin/colonias");
		} catch (err) {
			setError(
				err instanceof Error
					? err.message
					: t("common.errorGeneric", { action: t("common.errorActions.delete") }),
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
				title={
					isEdit
						? t("admin.colonias.editionForm.editTitle")
						: t("admin.colonias.editionForm.createTitle")
				}
				backLabel={t("admin.colonias.editionForm.backLabel")}
				onBack={() => navigate("/admin/colonias")}
				onSubmit={handleSubmit}
				submitLabel={
					isEdit
						? t("admin.colonias.editionForm.submitEdit")
						: t("admin.colonias.editionForm.submitCreate")
				}
				loading={loading}
				error={error}
			>
				<FormSection title={t("admin.colonias.editionForm.sectionDetails")}>
					<div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3">
						<Field
							label={t("admin.colonias.editionForm.labelName")}
							value={name}
							onChange={setName}
							required
						/>
						<Field
							label={t("admin.colonias.editionForm.labelStartDate")}
							value={startDate}
							type="date"
							onChange={setStartDate}
							required
						/>
						<Field
							label={t("admin.colonias.editionForm.labelEndDate")}
							value={endDate}
							type="date"
							onChange={setEndDate}
							required
						/>
						<Field
							label={t("admin.colonias.editionForm.labelPrice")}
							value={price}
							type="number"
							step="0.01"
							min="0"
							onChange={setPrice}
							required
						/>
						<div>
							<Field
								label={t("admin.colonias.editionForm.labelMaxCapacity")}
								value={maxCapacity}
								type="number"
								onChange={setMaxCapacity}
							/>
							<p className="mt-1 text-xs text-text-light">
								{t("admin.colonias.editionForm.labelMaxCapacityHint")}
							</p>
						</div>
						<div className="flex items-end pb-1">
							<CheckboxField
								label={t("admin.colonias.editionForm.labelWaitlist")}
								checked={waitlistEnabled}
								onChange={setWaitlistEnabled}
							/>
						</div>
					</div>
					<div className="mt-4">
						<Field
							label={t("admin.colonias.editionForm.labelObservations")}
							value={observations}
							onChange={setObservations}
						/>
					</div>
				</FormSection>

				{/* Delete button in edit mode */}
				{isEdit && (
					<div className="border-t border-border pt-6">
						<Button variant="danger" onClick={() => setShowDelete(true)}>
							{t("admin.colonias.editionForm.deleteTitle")}
						</Button>
						<p className="mt-2 text-xs text-text-light">
							{t("admin.colonias.editionForm.deleteMessage")}
						</p>
					</div>
				)}
			</AdminEntityForm>

			{showDelete && (
				<ConfirmDialog
					open={showDelete}
					title={t("admin.colonias.editionForm.deleteTitle")}
					message={t("admin.colonias.editionForm.deleteMessage")}
					confirmLabel={t("admin.colonias.editionForm.deleteConfirm")}
					variant="danger"
					onConfirm={handleDelete}
					onCancel={() => setShowDelete(false)}
				/>
			)}
		</>
	);
}
