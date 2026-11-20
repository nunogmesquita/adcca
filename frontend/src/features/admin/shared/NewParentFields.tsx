import { Field, SelectField } from "@/components/form";
import { RELATIONS } from "@/data/constants";
import { t } from "@/i18n";
import { validationMessages as msg, validateEmail, validatePhone } from "@/utils/validation";

export interface NewParentDraft {
	name: string;
	email: string;
	phone: string;
	relation: string;
}

export const EMPTY_NEW_PARENT: NewParentDraft = { name: "", email: "", phone: "", relation: "" };

/** Whether [draft] is enough to create a parent record: name, a valid email, relation, phone if given. */
export function isNewParentValid(draft: NewParentDraft): boolean {
	return (
		draft.name.trim() !== "" &&
		validateEmail(draft.email) &&
		draft.relation !== "" &&
		(!draft.phone || validatePhone(draft.phone))
	);
}

/** The draft as the API's new-parent body. */
export function toCreateParent(draft: NewParentDraft) {
	return {
		name: draft.name.trim(),
		email: draft.email.trim(),
		phone: draft.phone || undefined,
		relation: draft.relation,
		whatsAppConsent: false,
	};
}

/** Name, email, phone and relation of a guardian created on the spot from an athlete's page. */
export function NewParentFields({
	value,
	onChange,
}: Readonly<{ value: NewParentDraft; onChange: (next: NewParentDraft) => void }>) {
	const set = (key: keyof NewParentDraft) => (v: string) => onChange({ ...value, [key]: v });
	return (
		<div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
			<Field
				label={t("admin.parents.form.nameLabel")}
				value={value.name}
				onChange={set("name")}
				required
			/>
			<Field
				label={t("admin.parents.form.emailLabel")}
				value={value.email}
				type="email"
				onChange={set("email")}
				validate={validateEmail}
				errorMessage={msg.invalidEmail}
				required
			/>
			<Field
				label={t("admin.parents.form.phoneLabel")}
				value={value.phone}
				onChange={set("phone")}
				maxLength={9}
				digitsOnly
				validate={validatePhone}
				errorMessage={msg.invalidPhone}
			/>
			<SelectField
				label={t("admin.parents.form.relationLabel")}
				value={value.relation}
				options={RELATIONS.map((r) => ({ value: r.key, label: r.label }))}
				onChange={set("relation")}
				placeholder={t("admin.parents.form.relationPlaceholder")}
				required
			/>
		</div>
	);
}
