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
				<p className="text-label-caps mb-1 text-on-surface-variant">{label}</p>
				<p className="text-body-md text-on-surface">{display || "\u2014"}</p>
			</div>
		);
	}

	return (
		<div>
			<label className="block">
				<span className="text-label-caps mb-1 block text-on-surface-variant">
					{label}
					{required && <span className="text-primary ml-0.5">*</span>}
				</span>
				<div className="relative mt-1">
					<select
						value={value}
						onChange={(e) => onChange(e.target.value)}
						required={required}
						className="w-full appearance-none border border-outline bg-surface px-3 py-2.5 pr-10 text-sm text-on-surface transition focus:border-primary focus:outline-none"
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
					<span className="material-symbols-outlined pointer-events-none absolute right-3 top-1/2 -translate-y-1/2 text-[18px] text-on-surface-variant">
						arrow_drop_down
					</span>
				</div>
			</label>
		</div>
	);
}
