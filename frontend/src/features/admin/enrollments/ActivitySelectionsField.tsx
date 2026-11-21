import { SelectField } from "@/components/form";
import { ICONS } from "@/components/ui";
import { IconButton } from "@/components/ui/IconButton";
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
						<IconButton
							icon={ICONS.remove}
							label={t("common.remove")}
							tone="danger"
							bordered
							className="mb-0.5"
							onClick={() => onRemove(index)}
						/>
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
