import { DATE_INPUT_MAX, DATE_INPUT_MIN, formatDate } from "@/utils/dateUtils";
import { formatZipCode, ZIP_CODE_PLACEHOLDER } from "@/utils/validation";
import { FormField } from "./FormField";
import { useFormStep } from "./FormStepContext";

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
	min?: string;
	step?: string;
	placeholder?: string;
	validate?: (v: string) => boolean;
	errorMessage?: string;
	colSpan?: number;
	/** Custom filter applied to the input value on change */
	inputFilter?: (v: string) => string;
	/** Help under the field (shown inside a FormStep), e.g. the expected format. */
	hint?: string;
	/** A Portuguese postal code: typed as ____-___, the dash goes in by itself. */
	zipCode?: boolean;
	/** Browser autofill hint, e.g. "email", "tel-national". */
	autoComplete?: string;
	/** Which on-screen keyboard phones show; derived from the type when absent. */
	inputMode?: "text" | "numeric" | "decimal" | "tel" | "email";
	/** Capitalisation phones apply while typing, e.g. "characters" for a CC number. */
	autoCapitalize?: string;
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
	min,
	step,
	placeholder,
	validate,
	errorMessage,
	colSpan,
	inputFilter,
	hint,
	autoComplete,
	zipCode,
	inputMode,
	autoCapitalize,
}: Readonly<FieldProps>) {
	const spanClass = colSpan === 2 ? "sm:col-span-2" : "";
	const formStep = useFormStep();
	const showError = value && validate && !validate(value);
	const dateMin = type === "date" ? DATE_INPUT_MIN : undefined;
	const dateMax = type === "date" ? DATE_INPUT_MAX : undefined;
	const keyboard =
		inputMode ??
		(digitsOnly || zipCode
			? "numeric"
			: type === "email"
				? "email"
				: type === "tel"
					? "tel"
					: undefined);

	if (!editing) {
		return (
			<div className={spanClass}>
				<p className="text-label mb-1 text-on-surface-variant">{label}</p>
				<p className="text-body-md text-on-surface">
					{type === "date" && value ? formatDate(value) : value || "\u2014"}
				</p>
			</div>
		);
	}

	function handleChange(raw: string) {
		let v = raw;
		if (digitsOnly) v = v.replace(/\D/g, "");
		if (zipCode) v = formatZipCode(v);
		if (inputFilter) v = inputFilter(v);
		onChange(v);
	}

	// Inside a public form step: the shared conventions ("(opcional)" marker, hint, errors after
	// trying to continue). Admin forms outside a FormStep keep the compact layout below.
	if (formStep) {
		return (
			<FormField
				label={label}
				optional={!required}
				hint={hint}
				missing={Boolean(required) && !value.trim()}
				error={showError ? errorMessage : null}
				className={spanClass}
			>
				{(control) => (
					<input
						{...control}
						type={type}
						value={value}
						onChange={(e) => handleChange(e.target.value)}
						inputMode={keyboard}
						autoCapitalize={autoCapitalize}
						autoComplete={zipCode ? "postal-code" : autoComplete}
						maxLength={zipCode ? 8 : maxLength}
						placeholder={zipCode ? ZIP_CODE_PLACEHOLDER : placeholder}
						max={max ?? dateMax}
						min={min ?? dateMin}
						step={step}
						className="form-input"
					/>
				)}
			</FormField>
		);
	}

	return (
		<div className={spanClass}>
			<label className="block">
				<span className="text-label mb-1 block text-on-surface-variant">
					{label}
					{required && <span className="text-primary"> *</span>}
				</span>
				<input
					type={type}
					value={value}
					onChange={(e) => handleChange(e.target.value)}
					inputMode={keyboard}
					autoCapitalize={autoCapitalize}
					autoComplete={zipCode ? "postal-code" : autoComplete}
					maxLength={zipCode ? 8 : maxLength}
					max={max ?? dateMax}
					min={min ?? dateMin}
					step={step}
					placeholder={zipCode ? ZIP_CODE_PLACEHOLDER : placeholder}
					required={required}
					className={`mt-1 w-full border bg-surface px-3 py-2.5 text-sm text-on-surface transition focus:outline-none ${showError ? "border-status-danger-text" : "border-outline focus:border-on-surface"}`}
				/>
			</label>
			{showError && errorMessage && (
				<span className="mt-1 block text-xs text-status-danger-text">{errorMessage}</span>
			)}
		</div>
	);
}
