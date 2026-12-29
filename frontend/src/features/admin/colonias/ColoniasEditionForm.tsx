import { useState } from "react";
import { useNavigate, useParams, useSearchParams } from "react-router";
import {
	createColoniasEdition,
	deleteColoniasEdition,
	fetchAdminColoniasEdition,
	updateColoniasEdition,
} from "@/api/adminColonias";
import type { ColoniasEdition } from "@/api/colonias";
import { CheckboxField, Field, FormSection } from "@/components/form";
import { Alert, Button, ConfirmDialog, LoadError, LoadingState } from "@/components/ui";
import { AdminEntityForm } from "@/features/admin/shared/AdminEntityForm";
import { useAction } from "@/hooks/useAction";
import { useActiveSeason } from "@/hooks/useActiveSeason";
import { useAsync } from "@/hooks/useAsync";
import { t } from "@/i18n";

/** The page that creates an edition, or edits the one in its address. */
export function ColoniasEditionForm() {
	const { id } = useParams<{ id: string }>();
	const saved = useAsync(() => fetchAdminColoniasEdition(id as string), [id], Boolean(id));

	if (id && saved.status !== "ready") {
		return (
			<div className="max-w-4xl">
				{saved.status === "error" ? <LoadError onRetry={saved.reload} /> : <LoadingState />}
			</div>
		);
	}
	return <EditionForm key={id} edition={saved.data} />;
}

function EditionForm({ edition }: Readonly<{ edition: ColoniasEdition | null }>) {
	const navigate = useNavigate();
	const [searchParams] = useSearchParams();
	const { season: activeSeason } = useActiveSeason();
	const [values, setValues] = useState({
		name: edition?.name ?? "",
		startDate: edition?.startDate ?? "",
		endDate: edition?.endDate ?? "",
		price: edition?.price.toString() ?? "",
		maxCapacity: edition?.maxCapacity?.toString() ?? "",
		waitlistEnabled: edition?.waitlistEnabled ?? false,
		observations: edition?.observations ?? "",
	});
	const change = (patch: Partial<typeof values>) => setValues((now) => ({ ...now, ...patch }));
	const [confirmingDelete, setConfirmingDelete] = useState(false);
	const removal = useAction(t("common.errorGeneric", { action: t("common.errorActions.delete") }));

	const saving = useAction(
		t("common.errorGeneric", {
			action: t(edition ? "common.errorActions.save" : "common.errorActions.create"),
		}),
	);

	async function save() {
		const request = {
			name: values.name.trim(),
			startDate: values.startDate,
			endDate: values.endDate,
			season: edition?.season ?? searchParams.get("season") ?? activeSeason ?? "",
			price: Number(values.price),
			maxCapacity: values.maxCapacity ? Number(values.maxCapacity) : undefined,
			waitlistEnabled: values.waitlistEnabled,
			observations: values.observations || undefined,
		};
		await (edition ? updateColoniasEdition(edition.id, request) : createColoniasEdition(request));
		navigate("/admin/colonias");
	}

	async function remove(id: string) {
		const removed = await removal.run(() => deleteColoniasEdition(id));
		if (removed) navigate("/admin/colonias");
		else setConfirmingDelete(false);
	}

	return (
		<>
			<AdminEntityForm
				title={
					edition
						? t("admin.colonias.editionForm.editTitle")
						: t("admin.colonias.editionForm.createTitle")
				}
				backLabel={t("admin.colonias.editionForm.backLabel")}
				onBack={() => navigate("/admin/colonias")}
				onSubmit={(e) => {
					e.preventDefault();
					void saving.run(save);
				}}
				submitLabel={
					edition
						? t("admin.colonias.editionForm.submitEdit")
						: t("admin.colonias.editionForm.submitCreate")
				}
				loading={saving.busy}
				error={saving.error}
			>
				<FormSection title={t("admin.colonias.editionForm.sectionDetails")}>
					<div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3">
						<Field
							label={t("admin.colonias.editionForm.labelName")}
							value={values.name}
							onChange={(name) => change({ name })}
							required
						/>
						<Field
							label={t("admin.colonias.editionForm.labelStartDate")}
							value={values.startDate}
							type="date"
							onChange={(startDate) => change({ startDate })}
							required
						/>
						<Field
							label={t("admin.colonias.editionForm.labelEndDate")}
							value={values.endDate}
							type="date"
							onChange={(endDate) => change({ endDate })}
							required
						/>
						<Field
							label={t("admin.colonias.editionForm.labelPrice")}
							value={values.price}
							type="number"
							step="0.01"
							min="0"
							onChange={(price) => change({ price })}
							required
						/>
						<div>
							<Field
								label={t("admin.colonias.editionForm.labelMaxCapacity")}
								value={values.maxCapacity}
								type="number"
								onChange={(maxCapacity) => change({ maxCapacity })}
							/>
							<p className="mt-1 text-xs text-text-light">
								{t("admin.colonias.editionForm.labelMaxCapacityHint")}
							</p>
						</div>
						<div className="flex items-end pb-1">
							<CheckboxField
								label={t("admin.colonias.editionForm.labelWaitlist")}
								checked={values.waitlistEnabled}
								onChange={(waitlistEnabled) => change({ waitlistEnabled })}
							/>
						</div>
					</div>
					<div className="mt-4">
						<Field
							label={t("admin.colonias.editionForm.labelObservations")}
							value={values.observations}
							onChange={(observations) => change({ observations })}
						/>
					</div>
				</FormSection>

				{/* Delete button in edit mode */}
				{edition && (
					<div className="space-y-4 border-t border-border pt-6">
						{removal.error && <Alert>{removal.error}</Alert>}
						<Button variant="danger" onClick={() => setConfirmingDelete(true)}>
							{t("admin.colonias.editionForm.deleteTitle")}
						</Button>
					</div>
				)}
			</AdminEntityForm>

			{edition && confirmingDelete && (
				<ConfirmDialog
					open
					title={t("admin.colonias.editionForm.deleteTitle")}
					message={t("admin.colonias.editionForm.deleteMessage")}
					confirmLabel={t("admin.colonias.editionForm.deleteConfirm")}
					loading={removal.busy}
					onConfirm={() => remove(edition.id)}
					onCancel={() => setConfirmingDelete(false)}
				/>
			)}
		</>
	);
}
