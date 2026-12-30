import { FormField } from "@/components/form";

interface PortalFieldProps {
	label: string;
	value: string;
	onChange: (value: string) => void;
	type?: "text" | "email" | "tel" | "date";
	inputMode?: "text" | "numeric" | "tel" | "email";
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
	optional = true,
	autoComplete,
}: Readonly<PortalFieldProps>) {
	return (
		<FormField label={label} optional={optional}>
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
