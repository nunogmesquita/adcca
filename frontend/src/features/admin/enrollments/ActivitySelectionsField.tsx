import { SelectField } from "@/components/form";
import { ICONS } from "@/components/ui";
import { CreateButton } from "@/components/ui/CreateButton";
import { IconButton } from "@/components/ui/IconButton";
import { t } from "@/i18n";
import { emptySelection, type SelectionEntry } from "./enrollmentValues";

interface ActivitySelectionsFieldProps {
	readonly value: SelectionEntry[];
	readonly onChange: (selections: SelectionEntry[]) => void;
	readonly sports: string[];
	readonly levelsBySport: Record<string, string[]>;
}

const asOption = (name: string) => ({ value: name, label: name });

/** The sport and level of each activity chosen, with add and remove; the caller gives the title. */
export function ActivitySelectionsField({
	value,
	onChange,
	sports,
	levelsBySport,
}: ActivitySelectionsFieldProps) {
	const change = (id: string, patch: Partial<SelectionEntry>) =>
		onChange(value.map((entry) => (entry.id === id ? { ...entry, ...patch } : entry)));
	return (
		<div className="space-y-3">
			{value.map(({ id, sport, level }) => (
				<div key={id} className="flex items-end gap-3">
					<div className="flex-1">
						<SelectField
							label={t("admin.enrollments.form.sportLabel")}
							value={sport}
							options={sports.map(asOption)}
							onChange={(next) => change(id, { sport: next, level: "" })}
							placeholder={t("common.select")}
							required
						/>
					</div>
					<div className="flex-1">
						<SelectField
							label={t("admin.enrollments.form.levelLabel")}
							value={level}
							options={(levelsBySport[sport] ?? []).map(asOption)}
							onChange={(next) => change(id, { level: next })}
							placeholder={t("common.select")}
							disabled={!sport}
							required
						/>
					</div>
					{value.length > 1 && (
						<IconButton
							icon={ICONS.remove}
							label={t("common.remove")}
							tone="danger"
							bordered
							className="mb-0.5"
							onClick={() => onChange(value.filter((entry) => entry.id !== id))}
						/>
					)}
				</div>
			))}
			<CreateButton
				inSection
				label={t("admin.enrollments.form.addActivity")}
				onClick={() => onChange([...value, emptySelection()])}
			/>
		</div>
	);
}
