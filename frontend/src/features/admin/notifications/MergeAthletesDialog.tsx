import { useState } from "react";
import {
	fetchMergePreview,
	MERGE_FIELDS,
	type MergeAthleteView,
	type MergeField,
	mergeDuplicateReview,
} from "@/api/duplicateReviews";
import { FormDialog, LoadError, LoadingState } from "@/components/ui";
import { useAsync } from "@/hooks/useAsync";
import { t } from "@/i18n";

interface MergeAthletesDialogProps {
	reviewId: string;
	onClose: () => void;
	onMerged: () => void;
}

type Side = "first" | "second";

const EMPTY = t("admin.notifications.mergeDialog.empty");

const fieldLabel = (field: MergeField) => t(`admin.notifications.mergeDialog.fields.${field}`);

function displayValue(athlete: MergeAthleteView, field: MergeField): string {
	const value = athlete[field];
	return value === null || value === "" ? EMPTY : String(value);
}

/**
 * Merges the two athletes of a suspected duplicate: pick the record to keep, the value of every
 * field the two disagree on, and the parent; the result is shown before confirming.
 */
export function MergeAthletesDialog({
	reviewId,
	onClose,
	onMerged,
}: Readonly<MergeAthletesDialogProps>) {
	const { data: preview, status, reload } = useAsync(() => fetchMergePreview(reviewId), [reviewId]);
	const [keep, setKeep] = useState<Side>("second");
	// Which record each conflicting field is taken from.
	const [picks, setPicks] = useState<Partial<Record<MergeField, Side>>>({});
	const [parentSide, setParentSide] = useState<Side | null>(null);

	const kept = preview?.[keep];
	const other = preview?.[keep === "first" ? "second" : "first"];
	const parentsDiffer = preview ? preview.first.parent.id !== preview.second.parent.id : false;
	const chosenParent = parentSide ?? keep;

	/** The record a field of the merged athlete comes from. */
	function sourceOf(field: MergeField): MergeAthleteView | undefined {
		if (!preview || !kept || !other) return undefined;
		if (preview.conflicts.includes(field)) return preview[picks[field] ?? keep];
		// A field only one record fills is taken from whichever has it.
		return displayValue(kept, field) === EMPTY ? other : kept;
	}

	async function merge() {
		if (!preview || !kept) return;
		const fieldChoices: Partial<Record<MergeField, "KEEP" | "OTHER">> = {};
		for (const field of preview.conflicts) {
			fieldChoices[field] = (picks[field] ?? keep) === keep ? "KEEP" : "OTHER";
		}
		await mergeDuplicateReview(reviewId, {
			keepAthleteId: kept.id,
			fieldChoices,
			parentId: preview[chosenParent].parent.id,
		});
		onMerged();
	}

	return (
		<FormDialog
			title={t("admin.notifications.mergeDialog.title")}
			maxWidth="max-w-2xl"
			submitLabel={t("admin.notifications.mergeDialog.confirm")}
			submittingLabel={t("admin.notifications.mergeDialog.merging")}
			submitDisabled={!preview}
			onSubmit={merge}
			onClose={onClose}
		>
			{status === "loading" && <LoadingState />}
			{status === "error" && (
				<LoadError message={t("admin.notifications.mergeDialog.loadError")} onRetry={reload} />
			)}
			{preview && kept && (
				<div className="space-y-4 text-sm">
					<p className="text-text-light">{t("admin.notifications.mergeDialog.intro")}</p>

					<fieldset className="space-y-2">
						<legend className="text-label mb-1">
							{t("admin.notifications.mergeDialog.keepLegend")}
						</legend>
						{(["first", "second"] as const).map((side) => (
							<label key={side} className="flex items-center gap-2">
								<input
									type="radio"
									name="keep"
									checked={keep === side}
									onChange={() => {
										setKeep(side);
										setPicks({});
										setParentSide(null);
									}}
								/>
								<span>
									{preview[side].name} ({preview[side].birthDate}) ·{" "}
									{t("admin.notifications.mergeDialog.enrollments", {
										count: preview[side].enrollmentCount,
									})}
								</span>
							</label>
						))}
					</fieldset>

					<fieldset className="space-y-2">
						<legend className="text-label mb-1">
							{t("admin.notifications.mergeDialog.conflictsLegend")}
						</legend>
						{preview.conflicts.length === 0 && (
							<p className="text-text-light">{t("admin.notifications.mergeDialog.noConflicts")}</p>
						)}
						{preview.conflicts.map((field) => (
							<div key={field} className="grid grid-cols-[8rem_1fr] gap-2">
								<span className="text-text-light">{fieldLabel(field)}</span>
								<div className="flex flex-wrap gap-4">
									{(["first", "second"] as const).map((side) => (
										<label key={side} className="flex items-center gap-2">
											<input
												type="radio"
												name={`field-${field}`}
												aria-label={`${fieldLabel(field)}: ${displayValue(preview[side], field)}`}
												checked={(picks[field] ?? keep) === side}
												onChange={() => setPicks({ ...picks, [field]: side })}
											/>
											{displayValue(preview[side], field)}
										</label>
									))}
								</div>
							</div>
						))}
					</fieldset>

					{parentsDiffer && (
						<fieldset className="space-y-2">
							<legend className="text-label mb-1">
								{t("admin.notifications.mergeDialog.parentLegend")}
							</legend>
							{(["first", "second"] as const).map((side) => (
								<label key={side} className="flex items-center gap-2">
									<input
										type="radio"
										name="parent"
										checked={chosenParent === side}
										onChange={() => setParentSide(side)}
									/>
									{preview[side].parent.name} · {preview[side].parent.email}
								</label>
							))}
						</fieldset>
					)}

					<section aria-label={t("admin.notifications.mergeDialog.previewLegend")}>
						<h4 className="text-label mb-1">
							{t("admin.notifications.mergeDialog.previewLegend")}
						</h4>
						<dl className="grid grid-cols-[8rem_1fr] gap-x-2 gap-y-1 border border-outline bg-surface-dim p-3">
							{MERGE_FIELDS.map((field) => (
								<div key={field} className="contents">
									<dt className="text-text-light">{fieldLabel(field)}</dt>
									<dd>{displayValue(sourceOf(field) ?? kept, field)}</dd>
								</div>
							))}
							<dt className="text-text-light">
								{t("admin.notifications.mergeDialog.parentLegend")}
							</dt>
							<dd>{preview[chosenParent].parent.name}</dd>
						</dl>
					</section>
				</div>
			)}
		</FormDialog>
	);
}
