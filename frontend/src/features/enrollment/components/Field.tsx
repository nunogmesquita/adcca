import type { ReactNode } from "react";

interface FieldProps {
	label: string;
	required?: boolean;
	children: ReactNode;
}

export function Field({ label, required, children }: Readonly<FieldProps>) {
	return (
		// biome-ignore lint/a11y/noLabelWithoutControl: the control arrives as children; wrapping it gives it this accessible name
		<label className="block">
			<span className="mb-1 block text-sm font-medium text-gray-800">
				{label} {required && <span className="text-primary">*</span>}
			</span>
			{children}
		</label>
	);
}
