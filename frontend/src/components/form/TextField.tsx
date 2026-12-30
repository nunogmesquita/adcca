import { type InputHTMLAttributes, useId } from "react";

interface TextFieldProps
	extends Omit<InputHTMLAttributes<HTMLInputElement>, "value" | "onChange" | "className"> {
	readonly label: string;
	readonly value: string;
	readonly onChange: (value: string) => void;
	/** Extra classes for the input, e.g. a wide-tracked code. */
	readonly inputClassName?: string;
}

/**
 * A labelled text input outside a form step: sign-in, password and similar single forms. The rest of
 * the input's attributes (type, autoComplete, required...) pass through.
 */
export function TextField({
	label,
	value,
	onChange,
	inputClassName,
	id,
	...input
}: TextFieldProps) {
	const generated = useId();
	const inputId = id ?? generated;
	return (
		<div>
			<label className="text-label mb-1 block text-on-surface-variant" htmlFor={inputId}>
				{label}
			</label>
			<input
				{...input}
				id={inputId}
				value={value}
				onChange={(e) => onChange(e.target.value)}
				className={inputClassName ? `form-input ${inputClassName}` : "form-input"}
			/>
		</div>
	);
}
