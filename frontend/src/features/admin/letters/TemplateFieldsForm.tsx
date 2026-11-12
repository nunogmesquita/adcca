import type { LetterField } from "@/api/letters";
import { Field, TextAreaField } from "@/components/form";

interface TemplateFieldsFormProps {
	fields: readonly LetterField[];
	values: Readonly<Record<string, string>>;
	onChange: (values: Record<string, string>) => void;
	disabled?: boolean;
}

/** One input per blank, of the blank's kind: a line of text, a date or a few lines. */
export function TemplateFieldsForm({
	fields,
	values,
	onChange,
	disabled = false,
}: Readonly<TemplateFieldsFormProps>) {
	const set = (key: string) => (value: string) => onChange({ ...values, [key]: value });
	return (
		<div className="grid gap-4 sm:grid-cols-2">
			{fields.map((field) =>
				field.type === "LONG_TEXT" ? (
					<TextAreaField
						key={field.key}
						label={field.label}
						value={values[field.key] ?? ""}
						onChange={set(field.key)}
						disabled={disabled}
						rows={2}
						wide
					/>
				) : (
					<Field
						key={field.key}
						label={field.label}
						type={field.type === "DATE" ? "date" : "text"}
						value={values[field.key] ?? ""}
						onChange={set(field.key)}
						editing={!disabled}
						maxLength={500}
					/>
				),
			)}
		</div>
	);
}
