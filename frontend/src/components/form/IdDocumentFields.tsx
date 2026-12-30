import { ChipGroup } from "@/components/ui";
import { t } from "@/i18n";
import {
	ID_DOCUMENT_TYPES,
	type IdDocumentDraft,
	type IdDocumentValue,
	idDocumentLabel,
	idDocumentMaxLength,
	idDocumentNumberText,
	normalizeIdDocument,
	validateIdDocument,
} from "@/utils/idDocuments";
import { CcValidityWarning } from "./CcValidityWarning";
import { Field } from "./Field";

interface IdDocumentFieldsProps {
	/** Radio group name, unique on the page, e.g. "parent-document". */
	readonly name: string;
	readonly value: Readonly<IdDocumentDraft>;
	readonly onChange: (change: Partial<IdDocumentDraft>) => void;
	/** The document on file, if any: an unchanged CC is not held to the check digit. */
	readonly original?: IdDocumentValue | null;
	readonly editing?: boolean;
	/** Classes for the chips, e.g. "sm:col-span-2" to take a whole row of a two-column grid. */
	readonly typeClassName?: string;
}

/**
 * The identity document of an EE or athlete: which one (Cartão de Cidadão, Título de Residência or
 * Passaporte), its number, whose label, hint and check follow the choice, and until when it is
 * valid, with a warning when that is past or before the season ends. Read-only, it shows the three.
 */
export function IdDocumentFields({
	name,
	value: { idDocumentType: type, cc, ccValidity },
	onChange,
	original,
	editing = true,
	typeClassName = "",
}: IdDocumentFieldsProps) {
	const text = idDocumentNumberText(type);
	const validity = (
		<Field
			label={t("components.idDocument.validityLabel")}
			type="date"
			value={ccValidity}
			editing={editing}
			onChange={(next) => onChange({ ccValidity: next })}
		/>
	);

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
					value={cc}
					editing={false}
					onChange={() => {}}
				/>
				{validity}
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
				onChange={(idDocumentType) => onChange({ idDocumentType })}
				wrap
				className={typeClassName}
			/>
			<Field
				label={text.label}
				value={cc}
				onChange={(number) => onChange({ cc: normalizeIdDocument(type, number) })}
				maxLength={idDocumentMaxLength(type)}
				validate={(number) => validateIdDocument(type, number, original)}
				errorMessage={text.invalid}
				hint={text.hint}
				autoCapitalize="characters"
			/>
			<div>
				{validity}
				{/* Compares with the season's end, which nobody needs to load before there is a date. */}
				{ccValidity && <CcValidityWarning ccValidity={ccValidity} />}
			</div>
		</>
	);
}
