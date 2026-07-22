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
				<p className="text-xs font-medium text-text-light mb-1">{label}</p>
				<p className="text-sm text-gray-800">{checked ? "Sim" : "Não"}</p>
			</div>
		);
	}

	return (
		<div className="flex items-center gap-2 pt-5">
			<label className="flex items-center gap-2 text-sm text-gray-800 cursor-pointer">
				<input
					type="checkbox"
					checked={checked}
					onChange={(e) => onChange(e.target.checked)}
					className="h-4 w-4 rounded border-border text-primary focus:ring-primary"
				/>
				{label}
			</label>
		</div>
	);
}
