interface SelectFieldProps {
	label: string;
	value: string;
	options: { value: string; label: string }[];
	required?: boolean;
	editing?: boolean;
	onChange: (value: string) => void;
	placeholder?: string;
	/** Allow selecting an empty/null value */
	nullable?: boolean;
	/** Label for the null/empty option */
	nullLabel?: string;
	/** Override display value in read-only mode */
	displayValue?: string;
}

export function SelectField({
	label,
	value,
	options,
	required,
	editing = true,
	onChange,
	placeholder,
	nullable,
	nullLabel,
	displayValue,
}: Readonly<SelectFieldProps>) {
	if (!editing) {
		const display = displayValue ?? options.find((o) => o.value === value)?.label ?? value;
		return (
			<div>
				<p className="text-xs font-medium text-text-light mb-1">{label}</p>
				<p className="text-sm text-gray-800">{display || "\u2014"}</p>
			</div>
		);
	}

	return (
		<div>
			<label className="text-xs font-medium text-text-light mb-1 block">
				{label}
				{required && <span className="text-primary ml-0.5">*</span>}
				<select
					value={value}
					onChange={(e) => onChange(e.target.value)}
					required={required}
					className="mt-1 w-full rounded border border-border bg-white px-3 py-1.5 text-sm font-normal text-gray-800 focus:border-primary focus:outline-none"
				>
					{(nullable || placeholder) && (
						<option value="">{nullLabel ?? placeholder ?? "\u2014"}</option>
					)}
					{options.map((o) => (
						<option key={o.value} value={o.value}>
							{o.label}
						</option>
					))}
				</select>
			</label>
		</div>
	);
}
