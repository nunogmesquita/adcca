import type { ReactNode } from "react";
import { FormField } from "@/components/form";

interface PortalFieldProps {
	label: string;
	value: string;
	onChange: (value: string) => void;
	type?: "text" | "email" | "tel" | "date";
	inputMode?: "text" | "numeric" | "tel" | "email";
	hint?: ReactNode;
	optional?: boolean;
	autoComplete?: string;
}

/** One labelled text input of the portal's edit forms. */
export function PortalField({
	label,
	value,
	onChange,
	type = "text",
	inputMode,
	hint,
	optional = true,
	autoComplete,
}: Readonly<PortalFieldProps>) {
	return (
		<FormField label={label} hint={hint} optional={optional}>
			{(control) => (
				<input
					{...control}
					type={type}
					inputMode={inputMode}
					autoComplete={autoComplete}
					value={value}
					onChange={(e) => onChange(e.target.value)}
					className="form-input"
				/>
			)}
		</FormField>
	);
}
