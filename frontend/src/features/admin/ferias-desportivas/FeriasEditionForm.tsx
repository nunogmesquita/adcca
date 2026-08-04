import type React from "react";
import { useEffect, useState } from "react";
import { useNavigate, useParams, useSearchParams } from "react-router-dom";
import {
	createFeriasEdition,
	deleteFeriasEdition,
	fetchAdminFeriasEdition,
	updateFeriasEdition,
} from "@/api/adminFeriasDesportivas";
import {
	FERIAS_TYPE_LABELS,
	FERIAS_TYPES,
	type FeriasDesportivasType,
} from "@/api/feriasDesportivas";
import { Field, FormSection, SelectField } from "@/components/form";
import { Button, ConfirmDialog } from "@/components/ui";
import { AdminEntityForm } from "@/features/admin/shared/AdminEntityForm";
import { t } from "@/i18n";

interface TierFormData {
	key: string;
	label: string;
	priceAthlete: string;
	priceNonAthlete: string;
	unit: string;
}

export function FeriasEditionForm() {
	const navigate = useNavigate();
	const { id } = useParams<{ id: string }>();
	const [searchParams] = useSearchParams();
	const isEdit = !!id;

	// Form state
	const [type, setType] = useState<string>(searchParams.get("type") ?? "SUMMER");
	const [season, setSeason] = useState(searchParams.get("season") ?? "");
	const [startDate, setStartDate] = useState("");
	const [endDate, setEndDate] = useState("");
	const [maxCapacity, setMaxCapacity] = useState("");
	const [observations, setObservations] = useState("");
	const [tiers, setTiers] = useState<TierFormData[]>([
		{ key: crypto.randomUUID(), label: "", priceAthlete: "", priceNonAthlete: "", unit: "DAY" },
	]);

	const [loading, setLoading] = useState(false);
	const [loadingData, setLoadingData] = useState(isEdit);
	const [error, setError] = useState<string | null>(null);
	const [showDelete, setShowDelete] = useState(false);

	// Load existing edition for edit mode
	useEffect(() => {
		if (!id) return;
		setLoadingData(true);
		fetchAdminFeriasEdition(id)
			.then((edition) => {
				setType(edition.type);
				setSeason(edition.season);
				setStartDate(edition.startDate);
				setEndDate(edition.endDate);
				setMaxCapacity(edition.maxCapacity?.toString() ?? "");
				setObservations(edition.observations ?? "");
				setTiers(
					edition.tiers.map((tier) => ({
						key: crypto.randomUUID(),
						label: tier.label,
						priceAthlete: tier.priceAthlete.toString(),
						priceNonAthlete: tier.priceNonAthlete.toString(),
						unit: tier.unit,
					})),
				);
			})
			.catch((err) => setError(err.message))
			.finally(() => setLoadingData(false));
	}, [id]);

	function addTier() {
		setTiers((prev) => [
			...prev,
			{ key: crypto.randomUUID(), label: "", priceAthlete: "", priceNonAthlete: "", unit: "DAY" },
		]);
	}

	function removeTier(index: number) {
		setTiers((prev) => prev.filter((_, i) => i !== index));
	}

	function updateTier(index: number, field: keyof TierFormData, value: string) {
		setTiers((prev) => prev.map((tier, i) => (i === index ? { ...tier, [field]: value } : tier)));
	}

	async function handleSubmit(e: React.SyntheticEvent<HTMLFormElement, SubmitEvent>) {
		e.preventDefault();
		setLoading(true);
		setError(null);

		const tiersPayload = tiers
			.filter((tier) => tier.label.trim())
			.map((tier) => ({
				label: tier.label.trim(),
				priceAthlete: Number(tier.priceAthlete),
				priceNonAthlete: Number(tier.priceNonAthlete),
				unit: tier.unit,
			}));

		const derivedName = `Férias Desportivas ${FERIAS_TYPE_LABELS[type as FeriasDesportivasType]} ${season}`;

		try {
			if (isEdit && id) {
				await updateFeriasEdition(id, {
					name: derivedName,
					startDate,
					endDate,
					season,
					observations: observations || undefined,
					maxCapacity: maxCapacity ? Number(maxCapacity) : undefined,
					tiers: tiersPayload,
				});
			} else {
				await createFeriasEdition({
					name: derivedName,
					type,
					startDate,
					endDate,
					season,
					observations: observations || undefined,
					maxCapacity: maxCapacity ? Number(maxCapacity) : undefined,
					tiers: tiersPayload,
				});
			}
			navigate("/admin/ferias-desportivas");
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
			await deleteFeriasEdition(id);
			navigate("/admin/ferias-desportivas");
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

	const typeOptions = FERIAS_TYPES.map((ft) => ({
		value: ft,
		label: FERIAS_TYPE_LABELS[ft as FeriasDesportivasType],
	}));

	const unitOptions = [
		{ value: "DAY", label: t("admin.feriasDesportivas.editionForm.tierUnitDay") },
		{ value: "WEEK", label: t("admin.feriasDesportivas.editionForm.tierUnitWeek") },
	];

	return (
		<>
			<AdminEntityForm
				title={
					isEdit
						? t("admin.feriasDesportivas.editionForm.editTitle")
						: t("admin.feriasDesportivas.editionForm.createTitle")
				}
				backLabel={t("admin.feriasDesportivas.editionForm.backLabel")}
				onBack={() => navigate("/admin/ferias-desportivas")}
				onSubmit={handleSubmit}
				submitLabel={
					isEdit
						? t("admin.feriasDesportivas.editionForm.submitEdit")
						: t("admin.feriasDesportivas.editionForm.submitCreate")
				}
				loading={loading}
				error={error}
			>
				<FormSection title={t("admin.feriasDesportivas.editionForm.sectionDetails")}>
					<div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3">
						{!isEdit && (
							<SelectField
								label={t("admin.feriasDesportivas.editionForm.type")}
								value={type}
								options={typeOptions}
								onChange={setType}
								required
							/>
						)}
						<Field
							label={t("admin.feriasDesportivas.editionForm.season")}
							value={season}
							onChange={setSeason}
							required
						/>
						<Field
							label={t("admin.feriasDesportivas.editionForm.startDate")}
							value={startDate}
							type="date"
							onChange={setStartDate}
							required
						/>
						<Field
							label={t("admin.feriasDesportivas.editionForm.endDate")}
							value={endDate}
							type="date"
							onChange={setEndDate}
							required
						/>
						<div>
							<Field
								label={t("admin.feriasDesportivas.editionForm.maxCapacity")}
								value={maxCapacity}
								type="number"
								onChange={setMaxCapacity}
							/>
							<p className="mt-1 text-xs text-text-light">
								{t("admin.feriasDesportivas.editionForm.maxCapacityHint")}
							</p>
						</div>
					</div>
					<div className="mt-4">
						<Field
							label={t("admin.feriasDesportivas.editionForm.observations")}
							value={observations}
							onChange={setObservations}
						/>
					</div>
				</FormSection>

				{/* Price tiers */}
				<FormSection title={t("admin.feriasDesportivas.editionForm.sectionTiers")}>
					<div className="space-y-4">
						{tiers.map((tier, idx) => (
							<div
								key={tier.key}
								className="grid grid-cols-1 gap-3 rounded-lg border border-border p-4 sm:grid-cols-5"
							>
								<Field
									label={t("admin.feriasDesportivas.editionForm.tierLabel")}
									value={tier.label}
									onChange={(v) => updateTier(idx, "label", v)}
									required
								/>
								<Field
									label={t("admin.feriasDesportivas.editionForm.tierPriceAthlete")}
									value={tier.priceAthlete}
									type="number"
									onChange={(v) => updateTier(idx, "priceAthlete", v)}
									required
								/>
								<Field
									label={t("admin.feriasDesportivas.editionForm.tierPriceNonAthlete")}
									value={tier.priceNonAthlete}
									type="number"
									onChange={(v) => updateTier(idx, "priceNonAthlete", v)}
									required
								/>
								<SelectField
									label={t("admin.feriasDesportivas.editionForm.tierUnit")}
									value={tier.unit}
									options={unitOptions}
									onChange={(v) => updateTier(idx, "unit", v)}
									required
								/>
								<div className="flex items-center pt-5">
									{tiers.length > 1 && (
										<button
											type="button"
											onClick={() => removeTier(idx)}
											className="text-xs text-red-600 hover:underline cursor-pointer"
										>
											{t("admin.feriasDesportivas.editionForm.removeTier")}
										</button>
									)}
								</div>
							</div>
						))}
						<Button type="button" variant="outline" size="sm" onClick={addTier}>
							{t("admin.feriasDesportivas.editionForm.addTier")}
						</Button>
					</div>
				</FormSection>

				{/* Delete button for edit mode */}
				{isEdit && (
					<div className="border-t border-border pt-6">
						<Button variant="danger" onClick={() => setShowDelete(true)}>
							{t("common.delete")}
						</Button>
					</div>
				)}
			</AdminEntityForm>

			{showDelete && (
				<ConfirmDialog
					open={showDelete}
					title={t("admin.feriasDesportivas.editionForm.deleteTitle")}
					message={t("admin.feriasDesportivas.editionForm.deleteMessage")}
					confirmLabel={t("admin.feriasDesportivas.editionForm.deleteConfirm")}
					variant="danger"
					onConfirm={handleDelete}
					onCancel={() => setShowDelete(false)}
				/>
			)}
		</>
	);
}
