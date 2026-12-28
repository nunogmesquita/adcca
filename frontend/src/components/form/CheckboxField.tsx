import { InfoTip } from "@/components/ui/InfoTip";
import { t } from "@/i18n";

interface CheckboxFieldProps {
	label: string;
	checked: boolean;
	editing?: boolean;
	onChange: (value: boolean) => void;
	/** An explanation behind an "i" next to the label, for a flag whose name alone can mislead. */
	info?: { title: string; text: string };
	/** Shown but not changeable, e.g. a choice already saved that this form can't undo. */
	disabled?: boolean;
	/** Without the space on top that lines it up with labelled fields on the same row. */
	flush?: boolean;
}

export function CheckboxField({
	label,
	checked,
	editing = true,
	onChange,
	info,
	disabled = false,
	flush = false,
}: Readonly<CheckboxFieldProps>) {
	const tip = info && <InfoTip title={info.title}>{info.text}</InfoTip>;
	if (!editing) {
		return (
			<div>
				<p className="text-label mb-1 flex items-center gap-1.5 text-on-surface-variant">
					{label}
					{tip}
				</p>
				<p className="text-body-md text-on-surface">{checked ? t("common.yes") : t("common.no")}</p>
			</div>
		);
	}

	return (
		<div className={`flex items-center gap-2 ${flush ? "" : "pt-5"}`}>
			<label
				className={`flex items-center gap-2 text-sm text-on-surface ${disabled ? "cursor-not-allowed opacity-70" : "cursor-pointer"}`}
			>
				<input
					type="checkbox"
					checked={checked}
					disabled={disabled}
					onChange={(e) => onChange(e.target.checked)}
					className="checkbox-primary"
				/>
				{label}
			</label>
			{tip}
		</div>
	);
}
