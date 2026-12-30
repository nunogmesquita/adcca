import { DocumentValidityField, IdDocumentFields, NifField } from "@/components/form";
import type { PersonFieldsProps } from "./personFields";
import type { IdentityValues } from "./personValues";

/** A person's NIF, identity document and its validity, for the grid of the person's fields. */
export function IdentityFields<T extends IdentityValues>({
	name,
	value,
	onChange,
	documentOnFile,
	inDialog = false,
}: Omit<PersonFieldsProps<T>, "forCoach"> & {
	/** Radio group name, unique on the page, e.g. "athlete-document". */
	readonly name: string;
}) {
	const editing = onChange !== undefined;
	const set = (patch: Partial<IdentityValues>) => onChange?.({ ...value, ...patch });
	return (
		<>
			<NifField value={value.nif} editing={editing} onChange={(nif) => set({ nif })} />
			<IdDocumentFields
				name={name}
				type={value.idDocumentType}
				number={value.cc}
				onTypeChange={(idDocumentType) => set({ idDocumentType })}
				onNumberChange={(cc) => set({ cc })}
				original={documentOnFile}
				editing={editing}
				typeClassName={`sm:col-span-2${inDialog ? "" : " lg:col-span-3"}`}
			/>
			<DocumentValidityField
				value={value.ccValidity}
				editing={editing}
				onChange={(ccValidity) => set({ ccValidity })}
			/>
		</>
	);
}
