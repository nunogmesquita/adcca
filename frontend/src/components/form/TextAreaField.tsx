import { REQUIRED_MARK } from "./FormField";

interface TextAreaFieldProps {
	readonly label: string;
	readonly value: string;
	readonly onChange: (value: string) => void;
	/** When the box loses focus, e.g. to save what was typed. */
	readonly onBlur?: () => void;
	readonly rows?: number;
	readonly maxLength?: number;
	readonly placeholder?: string;
	readonly required?: boolean;
	readonly disabled?: boolean;
	/** Spans both columns of a two-column form grid. */
	readonly wide?: boolean;
	/** Fills the height left in a flex column, e.g. to end level with a card's neighbours. */
	readonly grow?: boolean;
}

/** A labelled multi-line text box, styled like the other admin form fields. */
export function TextAreaField({
	label,
	value,
	onChange,
	onBlur,
	rows = 3,
	maxLength,
	placeholder,
	required,
	disabled,
	wide,
	grow,
}: TextAreaFieldProps) {
	return (
		<div className={`${wide ? "sm:col-span-2" : ""} ${grow ? "flex flex-1 flex-col" : ""}`}>
			<label className={grow ? "flex flex-1 flex-col" : "block"}>
				<span
					className={`text-label mb-1 block text-on-surface-variant ${required ? REQUIRED_MARK : ""}`}
				>
					{label}
				</span>
				<textarea
					value={value}
					rows={rows}
					maxLength={maxLength}
					placeholder={placeholder}
					required={required}
					disabled={disabled}
					onChange={(e) => onChange(e.target.value)}
					onBlur={onBlur}
					className={`form-input resize-y ${grow ? "flex-1" : ""}`}
				/>
			</label>
		</div>
	);
}
