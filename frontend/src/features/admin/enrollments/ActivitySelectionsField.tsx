import { FormSection, SelectField } from "@/components/form";
import { t } from "@/i18n";
import type { SelectionEntry } from "./useSelections";

interface ActivitySelectionsFieldProps {
	selections: SelectionEntry[];
	sports: string[];
	levelsBySport: Record<string, string[]>;
	editing?: boolean;
	onAdd: () => void;
	onRemove: (index: number) => void;
	onUpdate: (index: number, field: keyof SelectionEntry, value: string) => void;
}

export function ActivitySelectionsField({
	selections,
	sports,
	levelsBySport,
	editing = true,
	onAdd,
	onRemove,
	onUpdate,
}: Readonly<ActivitySelectionsFieldProps>) {
	return (
		<FormSection title={t("admin.enrollments.form.sectionActivities")}>
			{!editing ? (
				<div className="flex flex-wrap gap-2">
					{selections.map((selection) => (
						<span
							key={selection.id}
							className="rounded bg-primary/10 px-2 py-1 text-sm font-medium text-primary"
						>
							{selection.sport} — {selection.level}
						</span>
					))}
				</div>
			) : (
				<div className="space-y-3">
					{selections.map((selection, index) => (
						<div key={selection.id} className="flex items-end gap-3">
							<div className="flex-1">
								<SelectField
									label={t("admin.enrollments.form.sportLabel")}
									value={selection.sport}
									options={sports.map((sport) => ({ value: sport, label: sport }))}
									onChange={(value) => {
										onUpdate(index, "sport", value);
										onUpdate(index, "level", "");
									}}
									placeholder={t("common.select")}
									required
								/>
							</div>
							<div className="flex-1">
								<SelectField
									label={t("admin.enrollments.form.levelLabel")}
									value={selection.level}
									options={(levelsBySport[selection.sport] ?? []).map((level) => ({
										value: level,
										label: level,
									}))}
									onChange={(value) => onUpdate(index, "level", value)}
									placeholder={t("common.select")}
									disabled={!selection.sport}
									required
								/>
							</div>
							{selections.length > 1 && (
								<button
									type="button"
									onClick={() => onRemove(index)}
									className="mb-0.5 rounded border border-border px-2 py-1.5 text-xs text-primary hover:bg-bg-light cursor-pointer"
									title={t("common.remove")}
								>
									✕
								</button>
							)}
						</div>
					))}
					<button
						type="button"
						onClick={onAdd}
						className="rounded border border-border px-3 py-1.5 text-xs font-medium text-text hover:bg-bg-light cursor-pointer"
					>
						{t("admin.enrollments.form.addActivity")}
					</button>
				</div>
			)}
		</FormSection>
	);
}
