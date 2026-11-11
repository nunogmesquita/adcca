import { SelectField } from "@/components/form";
import { ICONS, Icon } from "@/components/ui";
import { t } from "@/i18n";
import type { SelectionEntry } from "./useSelections";

interface ActivitySelectionsFieldProps {
	selections: SelectionEntry[];
	sports: string[];
	levelsBySport: Record<string, string[]>;
	onAdd: () => void;
	onRemove: (index: number) => void;
	onUpdate: (index: number, field: keyof SelectionEntry, value: string) => void;
}

/** The sport and level of each activity chosen, with add and remove; the caller gives the title. */
export function ActivitySelectionsField({
	selections,
	sports,
	levelsBySport,
	onAdd,
	onRemove,
	onUpdate,
}: Readonly<ActivitySelectionsFieldProps>) {
	return (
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
							className="mb-0.5 inline-flex h-8 w-8 shrink-0 cursor-pointer items-center justify-center rounded text-text-light hover:bg-surface-dim hover:text-status-danger-text pointer-coarse:h-11 pointer-coarse:w-11 border border-border"
							aria-label={t("common.remove")}
						>
							<Icon name={ICONS.remove} size={18} />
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
	);
}
