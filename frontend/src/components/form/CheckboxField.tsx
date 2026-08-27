import { t } from "@/i18n";

interface CheckboxFieldProps {
	label: string;
	checked: boolean;
	editing?: boolean;
	onChange: (value: boolean) => void;
}

export function CheckboxField({
	label,
	checked,
	editing = true,
	onChange,
}: Readonly<CheckboxFieldProps>) {
	if (!editing) {
		return (
			<div>
				<p className="text-label-caps mb-1 text-on-surface-variant">{label}</p>
				<p className="text-body-md text-on-surface">{checked ? t("common.yes") : t("common.no")}</p>
			</div>
		);
	}

	return (
		<div className="flex items-center gap-2 pt-5">
			<label className="flex cursor-pointer items-center gap-2 text-sm text-on-surface">
				<input
					type="checkbox"
					checked={checked}
					onChange={(e) => onChange(e.target.checked)}
					className="checkbox-primary"
				/>
				{label}
			</label>
		</div>
	);
}
