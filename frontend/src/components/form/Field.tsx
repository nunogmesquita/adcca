interface FieldProps {
	label: string;
	value: string;
	type?: string;
	required?: boolean;
	digitsOnly?: boolean;
	editing?: boolean;
	onChange: (value: string) => void;
	maxLength?: number;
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
	validate,
	errorMessage,
	colSpan,
}: Readonly<FieldProps>) {
	const spanClass = colSpan === 2 ? "sm:col-span-2" : "";
	const showError = value && validate && !validate(value);

	if (!editing) {
		return (
			<div className={spanClass}>
				<p className="text-xs font-medium text-text-light mb-1">{label}</p>
				<p className="text-sm text-gray-800">
					{type === "date" && value
						? new Date(value).toLocaleDateString("pt-PT")
						: value || "\u2014"}
				</p>
			</div>
		);
	}

	return (
		<div className={spanClass}>
			<label className="text-xs font-medium text-text-light mb-1 block">
				{label}
				{required && <span className="text-primary"> *</span>}
				<input
					type={type}
					value={value}
					onChange={(e) =>
						onChange(digitsOnly ? e.target.value.replace(/\D/g, "") : e.target.value)
					}
					inputMode={digitsOnly ? "numeric" : undefined}
					maxLength={maxLength}
					required={required}
					className={`mt-1 w-full rounded border bg-white px-3 py-1.5 text-sm font-normal text-gray-800 focus:border-primary focus:outline-none ${showError ? "border-red-400" : "border-border"}`}
				/>
			</label>
			{showError && errorMessage && (
				<span className="mt-1 block text-xs text-red-500">{errorMessage}</span>
			)}
		</div>
	);
}
