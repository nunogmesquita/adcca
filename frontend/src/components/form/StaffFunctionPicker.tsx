import { STAFF_FUNCTIONS, type StaffFunction, type StaffFunctionEntry } from "@/api/coachTeams";
import { ICONS, Icon } from "@/components/ui/Icon";
import { t } from "@/i18n";

const LABEL_MAX = 60;

interface StaffFunctionPickerProps {
	readonly value: readonly StaffFunctionEntry[];
	readonly onChange: (value: StaffFunctionEntry[]) => void;
	/** The functions on offer; all of them when absent. */
	readonly options?: readonly StaffFunction[];
	/** Replaces the default "Funções" heading and hint, e.g. for a person's roles. */
	readonly legend?: string;
	readonly hint?: string;
	/** Why the current choice can't be saved, shown under the options. */
	readonly error?: string | null;
}

/** The functions a person holds on a team: any number of them, "Outro" with its own name. */
export function StaffFunctionPicker({
	value,
	onChange,
	options = STAFF_FUNCTIONS,
	legend,
	hint,
	error,
}: StaffFunctionPickerProps) {
	const chosen = new Map(value.map((entry) => [entry.function, entry]));

	const toggle = (fn: StaffFunction) => {
		if (chosen.has(fn)) onChange(value.filter((entry) => entry.function !== fn));
		else onChange([...value, { function: fn, label: null }]);
	};

	const rename = (label: string) =>
		onChange(value.map((entry) => (entry.function === "OUTRO" ? { ...entry, label } : entry)));

	return (
		<fieldset className="min-w-0">
			<legend className="text-label mb-1 text-on-surface">
				{legend ?? t("coach.staff.functions")}
			</legend>
			<p className="mb-3 text-xs text-text-light">{hint ?? t("coach.staff.functionsHint")}</p>
			<div className="flex flex-wrap gap-2">
				{options.map((fn) => (
					<label key={fn} className="relative">
						<input
							type="checkbox"
							checked={chosen.has(fn)}
							onChange={() => toggle(fn)}
							className="peer sr-only"
						/>
						<span className="inline-flex min-h-11 cursor-pointer items-center gap-1.5 border border-outline bg-surface px-3.5 text-sm font-medium text-on-surface transition hover:bg-surface-dim peer-checked:border-navy-fill peer-checked:bg-navy-fill peer-checked:text-on-navy-fill peer-focus-visible:outline-2 peer-focus-visible:outline-offset-2 peer-focus-visible:outline-primary">
							{chosen.has(fn) && <Icon name={ICONS.check} size={18} />}
							{t(`coach.staff.function.${fn}`)}
						</span>
					</label>
				))}
			</div>
			{chosen.has("OUTRO") && (
				<label className="mt-3 block">
					<span className="text-label mb-1 block text-on-surface-variant">
						{t("coach.staff.otherLabel")}
					</span>
					<input
						type="text"
						value={chosen.get("OUTRO")?.label ?? ""}
						onChange={(e) => rename(e.target.value)}
						maxLength={LABEL_MAX}
						placeholder={t("coach.staff.otherLabelPlaceholder")}
						className="form-input"
					/>
				</label>
			)}
			{error && (
				<p role="alert" className="mt-2 text-xs text-status-danger-text">
					{error}
				</p>
			)}
		</fieldset>
	);
}

/** Why [functions] can't be saved yet, or null when they can. */
export function staffFunctionsProblem(functions: readonly StaffFunctionEntry[]): string | null {
	if (functions.length === 0) return t("coach.staff.functionsRequired");
	if (functions.some((f) => f.function === "OUTRO" && !f.label?.trim())) {
		return t("coach.staff.otherLabelRequired");
	}
	return null;
}
