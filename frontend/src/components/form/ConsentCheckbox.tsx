import { useId } from "react";
import { t } from "@/i18n";
import { useFormStep } from "./FormStepContext";

interface ConsentCheckboxProps {
	readonly checked: boolean;
	readonly onChange: (checked: boolean) => void;
	/** The declaration being accepted. */
	readonly children: string;
	/** Optional declarations say so; required ones are flagged if left unticked on submit. */
	readonly optional?: boolean;
}

/** A declaration the visitor ticks to accept, with a large tap target. */
export function ConsentCheckbox({
	checked,
	onChange,
	children,
	optional = false,
}: ConsentCheckboxProps) {
	const id = useId();
	const step = useFormStep();
	const missing = !optional && !checked && step?.showErrors;

	return (
		<div className="flex flex-col gap-1">
			<label htmlFor={id} className="flex cursor-pointer items-start gap-3 py-1">
				<input
					id={id}
					type="checkbox"
					checked={checked}
					onChange={(e) => onChange(e.target.checked)}
					required={!optional}
					aria-invalid={missing || undefined}
					aria-describedby={missing ? `${id}-error` : undefined}
					className="checkbox-primary mt-0.5"
				/>
				<span className="text-body-sm text-on-surface">
					{children}
					{optional && (
						<span className="text-text-muted"> {t("components.formField.optional")}</span>
					)}
				</span>
			</label>
			{missing && (
				<p id={`${id}-error`} className="text-body-sm ml-8 text-status-danger-text">
					{t("components.formField.mustAccept")}
				</p>
			)}
		</div>
	);
}
