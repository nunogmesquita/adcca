import { ChipGroup } from "@/components/ui";
import { t } from "@/i18n";
import {
	ID_DOCUMENT_TYPES,
	type IdDocumentType,
	type IdDocumentValue,
	idDocumentLabel,
	idDocumentMaxLength,
	idDocumentNumberText,
	normalizeIdDocument,
	validateIdDocument,
} from "@/utils/idDocuments";
import { Field } from "./Field";

interface IdDocumentFieldsProps {
	/** Radio group name, unique on the page, e.g. "parent-document". */
	readonly name: string;
	readonly type: IdDocumentType;
	readonly number: string;
	readonly onTypeChange: (type: IdDocumentType) => void;
	readonly onNumberChange: (number: string) => void;
	/** The document on file, if any: an unchanged CC is not held to the check digit. */
	readonly original?: IdDocumentValue | null;
	readonly editing?: boolean;
	readonly required?: boolean;
	/** Classes for the chips, e.g. "sm:col-span-2" to take a whole row of a two-column grid. */
	readonly typeClassName?: string;
}

/**
 * The identity document of an EE or athlete: which one (Cartão de Cidadão, Título de Residência or
 * Passaporte) and its number, whose label, hint and check follow the choice. Read-only, it shows
 * the document's name and number.
 */
export function IdDocumentFields({
	name,
	type,
	number,
	onTypeChange,
	onNumberChange,
	original,
	editing = true,
	required,
	typeClassName = "",
}: IdDocumentFieldsProps) {
	const text = idDocumentNumberText(type);

	if (!editing) {
		return (
			<>
				<Field
					label={t("components.idDocument.typeLabel")}
					value={idDocumentLabel(type)}
					editing={false}
					onChange={() => {}}
				/>
				<Field
					label={t("components.idDocument.numberLabel")}
					value={number}
					editing={false}
					onChange={() => {}}
				/>
			</>
		);
	}

	return (
		<>
			<ChipGroup
				legend={t("components.idDocument.legend")}
				name={name}
				options={ID_DOCUMENT_TYPES.map((value) => ({ value, label: idDocumentLabel(value) }))}
				value={type}
				onChange={onTypeChange}
				wrap
				className={typeClassName}
			/>
			<Field
				label={text.label}
				value={number}
				onChange={(v) => onNumberChange(normalizeIdDocument(type, v))}
				required={required}
				maxLength={idDocumentMaxLength(type)}
				validate={(v) => validateIdDocument(type, v, original)}
				errorMessage={text.invalid}
				hint={text.hint}
				autoCapitalize="characters"
			/>
		</>
	);
}
