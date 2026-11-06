import type { UpdateParentRequest } from "@/api/parents";
import { CheckboxField, Field, SelectField } from "@/components/form";
import { RELATIONS } from "@/data/constants";
import { DetailSection } from "@/features/admin/shared/DetailSection";
import { t } from "@/i18n";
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
	/** The discount applies because the parent is an active coach, not because of the flag. */
	coachChildAutomatic?: boolean;
	/** Leaves out NIF and CC, which coaches are not shown, instead of listing them as blank. */
	hideIdentity?: boolean;
}

export function ParentForm({
	form,
	editing,
	onChange,
	coachChildAutomatic = false,
	hideIdentity = false,
}: Readonly<ParentFormProps>) {
	function set(patch: Partial<UpdateParentRequest>) {
		onChange({ ...form, ...patch });
	}

	return (
		<DetailSection title={t("admin.parents.sections.personalInfo")}>
			<div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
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
				{!hideIdentity && (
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
						<Field
							label={t("admin.parents.form.ccLabel")}
							value={form.cc ?? ""}
							editing={editing}
							onChange={(v) => set({ cc: v || undefined })}
							maxLength={13}
						/>
						<Field
							label={t("admin.parents.form.ccValidityLabel")}
							value={form.ccValidity ?? ""}
							type="date"
							editing={editing}
							onChange={(v) => set({ ccValidity: v || undefined })}
						/>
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
				<div>
					<CheckboxField
						label={t("admin.parents.form.coachChildDiscount")}
						checked={form.coachChildDiscount ?? false}
						editing={editing}
						onChange={(v) => set({ coachChildDiscount: v })}
					/>
					{coachChildAutomatic && (
						<p className="mt-1 text-xs text-on-surface-variant">
							{t("admin.parents.form.coachChildAutomatic")}
						</p>
					)}
				</div>
			</div>
		</DetailSection>
	);
}
