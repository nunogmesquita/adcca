import type { ReactNode } from "react";
import { ICONS, Icon } from "@/components/ui";
import { FormField } from "./FormField";
import { useFormStep } from "./FormStepContext";

interface SelectFieldProps {
	label: string;
	value: string;
	options: { value: string; label: string }[];
	required?: boolean;
	editing?: boolean;
	disabled?: boolean;
	onChange: (value: string) => void;
	placeholder?: string;
	/** Allow selecting an empty/null value */
	nullable?: boolean;
	/** Label for the null/empty option */
	nullLabel?: string;
	/** Override display value in read-only mode */
	displayValue?: string;
	/** Optional action rendered next to the select (e.g. a create button) */
	action?: ReactNode;
}

export function SelectField({
	label,
	value,
	options,
	required,
	editing = true,
	disabled,
	onChange,
	placeholder,
	nullable,
	nullLabel,
	displayValue,
	action,
}: Readonly<SelectFieldProps>) {
	const formStep = useFormStep();
	if (!editing) {
		const display = displayValue ?? options.find((o) => o.value === value)?.label ?? value;
		return (
			<div>
				<p className="text-label mb-1 text-on-surface-variant">{label}</p>
				<p className="text-body-md text-on-surface">{display || "\u2014"}</p>
			</div>
		);
	}

	// Inside a public form step: the shared field conventions ("(opcional)", errors after trying
	// to continue). Elsewhere (admin, filters) the compact layout below.
	if (formStep && !action) {
		return (
			<FormField label={label} optional={!required} missing={Boolean(required) && !value}>
				{(control) => (
					<select
						{...control}
						value={value}
						onChange={(e) => onChange(e.target.value)}
						disabled={disabled}
						className="form-input"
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
				)}
			</FormField>
		);
	}

	return (
		<div>
			<label className="flex flex-col">
				<span className="text-label mb-1 text-on-surface-variant">
					{label}
					{required && <span className="text-primary ml-0.5">*</span>}
				</span>
				<div
					className={`relative in-[.public-site]:mt-1${action ? " flex items-center gap-2" : ""}`}
				>
					<div className="relative flex-1">
						<select
							value={value}
							onChange={(e) => onChange(e.target.value)}
							required={required}
							disabled={disabled}
							className={`form-input appearance-none pr-10 in-[.public-site]:min-h-0 in-[.public-site]:px-3 in-[.public-site]:pr-10 in-[.public-site]:text-sm ${disabled ? "cursor-not-allowed bg-surface-variant" : ""}`}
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
						<Icon
							name={ICONS.expand}
							size={20}
							className="pointer-events-none absolute right-3 top-1/2 -translate-y-1/2 text-on-surface-variant in-[.public-site]:hidden"
						/>
						<Icon
							name="arrow_drop_down"
							size={18}
							className="pointer-events-none absolute right-3 top-1/2 hidden -translate-y-1/2 text-on-surface-variant in-[.public-site]:block"
						/>
					</div>
					{action}
				</div>
			</label>
		</div>
	);
}
