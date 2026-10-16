interface TextAreaFieldProps {
	readonly label: string;
	readonly value: string;
	readonly onChange: (value: string) => void;
	readonly rows?: number;
	readonly maxLength?: number;
	readonly placeholder?: string;
	readonly disabled?: boolean;
	/** Spans both columns of a two-column form grid. */
	readonly wide?: boolean;
}

/** A labelled multi-line text box, styled like the other admin form fields. */
export function TextAreaField({
	label,
	value,
	onChange,
	rows = 3,
	maxLength,
	placeholder,
	disabled,
	wide,
}: TextAreaFieldProps) {
	return (
		<div className={wide ? "sm:col-span-2" : ""}>
			<label className="block">
				<span className="text-label mb-1 block text-on-surface-variant">{label}</span>
				<textarea
					value={value}
					rows={rows}
					maxLength={maxLength}
					placeholder={placeholder}
					disabled={disabled}
					onChange={(e) => onChange(e.target.value)}
					className="form-input resize-y"
				/>
			</label>
		</div>
	);
}
