import { type ReactNode, useId } from "react";
import { t } from "@/i18n";
import { useFormStep } from "./FormStepContext";

/** Attributes to spread on the field's control so its label, hint and error are wired up. */
export interface FormControlProps {
	readonly id: string;
	readonly required?: boolean;
	readonly "aria-invalid"?: boolean;
	readonly "aria-describedby"?: string;
}

interface FormFieldProps {
	readonly label: string;
	/** Marks the field "(opcional)"; required fields carry no marker. */
	readonly optional?: boolean;
	/** Help under the field, e.g. the expected format. */
	readonly hint?: ReactNode;
	/** A problem with what was typed (wrong NIF, bad date); shown straight away. */
	readonly error?: string | null;
	/** Required and still empty; reported only after the visitor tries to continue. */
	readonly missing?: boolean;
	readonly className?: string;
	readonly children: (control: FormControlProps) => ReactNode;
}

/**
 * A labelled form field. The control comes from children as a render function and receives the
 * id and aria attributes, so screen readers announce the label, hint and error together.
 */
export function FormField({
	label,
	optional = false,
	hint,
	error,
	missing = false,
	className = "",
	children,
}: FormFieldProps) {
	const id = useId();
	const step = useFormStep();
	const message = error || (missing && step?.showErrors ? t("components.formField.missing") : null);
	const hintId = hint ? `${id}-hint` : undefined;
	const errorId = message ? `${id}-error` : undefined;
	const describedBy = [errorId, hintId].filter(Boolean).join(" ") || undefined;

	return (
		<div className={`flex flex-col gap-1.5 ${className}`}>
			<label htmlFor={id} className="text-label text-on-surface">
				{label}
				{optional && (
					<span className="font-normal text-text-muted"> {t("components.formField.optional")}</span>
				)}
			</label>
			{children({
				id,
				required: !optional || undefined,
				"aria-invalid": message ? true : undefined,
				"aria-describedby": describedBy,
			})}
			{message && (
				<p id={errorId} className="text-body-sm flex items-start gap-1 text-status-danger-text">
					<span className="material-symbols-outlined text-[18px]" aria-hidden="true">
						error
					</span>
					{message}
				</p>
			)}
			{hint && (
				<p id={hintId} className="text-body-sm text-text-muted">
					{hint}
				</p>
			)}
		</div>
	);
}
