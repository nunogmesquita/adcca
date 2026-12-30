import type { ReactNode } from "react";
import {
	CheckboxField,
	EmailField,
	Field,
	IdDocumentFields,
	NifField,
	PhoneField,
	RelationField,
} from "@/components/form";
import { t } from "@/i18n";
import { type PersonFieldsProps, personGrid, personRow } from "./personFields";
import type { GuardianValues } from "./personValues";

/** A guardian's data: read-only in a record's section, editable in its dialog and in a form. */
export function GuardianFields({
	value,
	onChange,
	documentOnFile,
	inDialog,
	forCoach = false,
	contactOnly = false,
	phoneRequired,
	children,
}: PersonFieldsProps<GuardianValues> & {
	/** Asks only who they are and how to reach them; the rest is added on their own page. */
	readonly contactOnly?: boolean;
	/** An enrolment needs a phone number to call. */
	readonly phoneRequired?: boolean;
	/** More fields for the end of the grid. */
	readonly children?: ReactNode;
}) {
	const editing = onChange !== undefined;
	const set = (patch: Partial<GuardianValues>) => onChange?.({ ...value, ...patch });
	return (
		<div className={personGrid(inDialog)}>
			<Field
				label={t("admin.shared.fieldLabels.name")}
				value={value.name}
				required
				editing={editing}
				onChange={(name) => set({ name })}
			/>
			<EmailField
				value={value.email}
				required
				editing={editing}
				onChange={(email) => set({ email })}
			/>
			<PhoneField
				value={value.phone}
				required={phoneRequired}
				editing={editing}
				onChange={(phone) => set({ phone })}
			/>
			<RelationField
				value={value.relation}
				editing={editing}
				onChange={(relation) => set({ relation })}
			/>
			{!forCoach && !contactOnly && (
				<>
					<NifField value={value.nif} editing={editing} onChange={(nif) => set({ nif })} />
					<IdDocumentFields
						name="guardian-document"
						value={value}
						onChange={set}
						original={documentOnFile}
						editing={editing}
						typeClassName={personRow(inDialog)}
					/>
				</>
			)}
			{!contactOnly && (
				<CheckboxField
					label={t("admin.shared.fieldLabels.whatsAppConsent")}
					checked={value.whatsAppConsent}
					editing={editing}
					onChange={(whatsAppConsent) => set({ whatsAppConsent })}
				/>
			)}
			{children}
		</div>
	);
}
