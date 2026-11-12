import type { LetterField, LetterFieldType } from "@/api/letters";
import { Field, SelectField } from "@/components/form";
import { t } from "@/i18n";

const TYPES: LetterFieldType[] = ["TEXT", "DATE", "LONG_TEXT"];

interface TemplateFieldsEditorProps {
	fields: readonly LetterField[];
	onChange: (fields: LetterField[]) => void;
}

/** The blanks found in a template's text: the label each shows in the form, and its kind. */
export function TemplateFieldsEditor({ fields, onChange }: Readonly<TemplateFieldsEditorProps>) {
	if (fields.length === 0) {
		return <p className="text-sm text-text-light">{t("admin.letters.templateEditor.noFields")}</p>;
	}
	const update = (key: string, patch: Partial<LetterField>) =>
		onChange(fields.map((field) => (field.key === key ? { ...field, ...patch } : field)));
	const typeOptions = TYPES.map((type) => ({
		value: type,
		label: t(`admin.letters.fieldTypes.${type}`),
	}));

	return (
		<ul className="divide-y divide-border">
			{fields.map((field) => (
				<li
					key={field.key}
					className="grid gap-3 py-3 first:pt-0 sm:grid-cols-[minmax(0,8rem)_1fr_10rem] sm:items-end"
				>
					<div>
						<p className="text-label mb-1 text-on-surface-variant">
							{t("admin.letters.templateEditor.fieldKey")}
						</p>
						<code className="rounded bg-status-info-bg px-1.5 py-0.5 text-xs text-status-info-text">
							{field.key}
						</code>
					</div>
					<Field
						label={t("admin.letters.templateEditor.fieldLabel")}
						value={field.label}
						onChange={(label) => update(field.key, { label })}
						maxLength={200}
					/>
					<SelectField
						label={t("admin.letters.templateEditor.fieldType")}
						value={field.type}
						options={typeOptions}
						onChange={(type) => update(field.key, { type: type as LetterFieldType })}
					/>
				</li>
			))}
		</ul>
	);
}
