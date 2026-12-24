import type { UpdateParentRequest } from "@/api/parents";
import {
	CcValidityWarning,
	CheckboxField,
	Field,
	IdDocumentFields,
	SelectField,
} from "@/components/form";
import { RELATIONS } from "@/data/constants";
import { t } from "@/i18n";
import type { IdDocumentValue } from "@/utils/idDocuments";
import {
	validationMessages as msg,
	validateEmail,
	validateNif,
	validatePhone,
} from "@/utils/validation";

interface ParentFormProps {
	form: UpdateParentRequest;
	editing: boolean;
	onChange: (form: UpdateParentRequest) => void;
	/** Whether the coach-child discount applies, which only the coach match or link decides. */
	coachChild?: boolean;
	/** Leaves out what coaches are not shown, instead of listing it as blank: NIF, CC and discounts. */
	forCoach?: boolean;
	/** Two columns at most, for the narrower edit dialog. */
	inDialog?: boolean;
	/** The document on file: an unchanged CC is not held to the check digit. */
	documentOnFile?: IdDocumentValue | null;
}

/** The guardian's own data: read-only in the record's section, editable in its dialog. */
export function ParentFields({
	form,
	editing,
	onChange,
	coachChild = false,
	forCoach = false,
	inDialog = false,
	documentOnFile,
}: Readonly<ParentFormProps>) {
	function set(patch: Partial<UpdateParentRequest>) {
		onChange({ ...form, ...patch });
	}

	return (
		<div
			className={
				inDialog
					? "grid grid-cols-1 gap-4 sm:grid-cols-2"
					: "grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3"
			}
		>
			<Field
				label={t("admin.parents.form.nameLabel")}
				value={form.name}
				required
				editing={editing}
				onChange={(v) => set({ name: v })}
			/>
			<Field
				label={t("admin.parents.form.emailLabel")}
				value={form.email}
				type="email"
				required
				editing={editing}
				onChange={(v) => set({ email: v })}
				validate={validateEmail}
				errorMessage={msg.invalidEmail}
			/>
			<Field
				label={t("admin.parents.form.phoneLabel")}
				value={form.phone ?? ""}
				editing={editing}
				onChange={(v) => set({ phone: v || undefined })}
				maxLength={9}
				digitsOnly
				validate={validatePhone}
				errorMessage={msg.invalidPhone}
			/>
			{!forCoach && (
				<>
					<Field
						label={t("admin.parents.form.nifLabel")}
						value={form.nif ?? ""}
						editing={editing}
						onChange={(v) => set({ nif: v || undefined })}
						maxLength={9}
						digitsOnly
						validate={validateNif}
						errorMessage={msg.invalidNif}
					/>
					<IdDocumentFields
						name="parent-document"
						type={form.idDocumentType ?? "CITIZEN_CARD"}
						number={form.cc ?? ""}
						onTypeChange={(idDocumentType) => set({ idDocumentType })}
						onNumberChange={(v) => set({ cc: v || undefined })}
						original={documentOnFile}
						editing={editing}
						typeClassName="sm:col-span-2"
					/>
					<div>
						<Field
							label={t("components.idDocument.validityLabel")}
							value={form.ccValidity ?? ""}
							type="date"
							editing={editing}
							onChange={(v) => set({ ccValidity: v || undefined })}
						/>
						{editing && <CcValidityWarning ccValidity={form.ccValidity} />}
					</div>
				</>
			)}
			<SelectField
				label={t("admin.parents.form.relationLabel")}
				value={form.relation}
				options={RELATIONS.map((r) => ({ value: r.key, label: r.label }))}
				required
				editing={editing}
				onChange={(v) => set({ relation: v })}
				placeholder={t("admin.parents.form.relationPlaceholder")}
			/>
			<CheckboxField
				label={t("admin.parents.form.whatsAppConsent")}
				checked={form.whatsAppConsent}
				editing={editing}
				onChange={(v) => set({ whatsAppConsent: v })}
			/>
			{!forCoach && (
				<CheckboxField
					label={t("admin.parents.form.coachChildDiscount")}
					checked={coachChild}
					editing={false}
					onChange={() => {}}
					info={{
						title: t("admin.parents.form.coachChildDiscount"),
						text: t("admin.parents.form.coachChildRule"),
					}}
				/>
			)}
		</div>
	);
}
