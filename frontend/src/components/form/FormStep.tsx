import { type ReactNode, useMemo, useState } from "react";
import { FormStepContext } from "./FormStepContext";

interface FormStepProps {
	readonly title: string;
	readonly subtitle?: ReactNode;
	readonly children: ReactNode;
}

/**
 * One step of a multi-step form: its heading and fields. Fields inside only show "missing"
 * errors once the visitor tries to continue, so an empty form doesn't open covered in red.
 */
export function FormStep({ title, subtitle, children }: FormStepProps) {
	const [showErrors, setShowErrors] = useState(false);
	const state = useMemo(
		() => ({ showErrors, markAttempted: () => setShowErrors(true) }),
		[showErrors],
	);

	return (
		<FormStepContext.Provider value={state}>
			<div data-form-step className="flex flex-col gap-6">
				<header>
					<h2 className="text-headline-lg text-on-surface">{title}</h2>
					{subtitle && <p className="text-body-md mt-2 text-on-surface-variant">{subtitle}</p>}
				</header>
				{children}
			</div>
		</FormStepContext.Provider>
	);
}
