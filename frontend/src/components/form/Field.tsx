interface FieldProps {
	label: string;
	value: string;
	type?: string;
	required?: boolean;
	digitsOnly?: boolean;
	editing?: boolean;
	onChange: (value: string) => void;
	maxLength?: number;
	max?: string;
	validate?: (v: string) => boolean;
	errorMessage?: string;
	colSpan?: number;
}

export function Field({
	label,
	value,
	type = "text",
	required,
	digitsOnly,
	editing = true,
	onChange,
	maxLength,
	max,
	validate,
	errorMessage,
	colSpan,
}: Readonly<FieldProps>) {
	const spanClass = colSpan === 2 ? "sm:col-span-2" : "";
	const showError = value && validate && !validate(value);

	if (!editing) {
		return (
			<div className={spanClass}>
				<p className="text-label-caps mb-1 text-on-surface-variant">{label}</p>
				<p className="text-body-md text-on-surface">
					{type === "date" && value
						? new Date(value).toLocaleDateString("pt-PT")
						: value || "\u2014"}
				</p>
			</div>
		);
	}

	return (
		<div className={spanClass}>
			<label className="block">
				<span className="text-label-caps mb-1 block text-on-surface-variant">
					{label}
					{required && <span className="text-primary"> *</span>}
				</span>
				<input
					type={type}
					value={value}
					onChange={(e) =>
						onChange(digitsOnly ? e.target.value.replace(/\D/g, "") : e.target.value)
					}
					inputMode={digitsOnly ? "numeric" : undefined}
					maxLength={maxLength}
					max={max}
					required={required}
					className={`mt-1 w-full border bg-surface px-3 py-2.5 text-sm text-on-surface transition focus:outline-none ${showError ? "border-primary" : "border-outline focus:border-primary"}`}
				/>
			</label>
			{showError && errorMessage && (
				<span className="mt-1 block text-xs text-primary">{errorMessage}</span>
			)}
		</div>
	);
}
