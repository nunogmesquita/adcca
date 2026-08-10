import type React from "react";
import { useState } from "react";
import {
	type CreateParentRequest,
	createParent,
	type ParentDetail,
	updateParent,
} from "@/api/admin.ts";
import { CheckboxField, Field, FormSection, SelectField } from "@/components/form";
import { RELATIONS } from "@/data/constants.ts";
import { AdminEntityForm } from "@/features/admin/shared/AdminEntityForm";
import { t } from "@/i18n";
import {
	validationMessages as msg,
	validateEmail,
	validateNif,
	validatePhone,
} from "@/utils/validation";

interface CreateParentFormProps {
	initial?: ParentDetail;
	onSave: (saved: ParentDetail) => void;
	onCancel: () => void;
}

export function CreateParentForm({ initial, onSave, onCancel }: Readonly<CreateParentFormProps>) {
	const isEdit = !!initial;
	const [name, setName] = useState(initial?.name ?? "");
	const [email, setEmail] = useState(initial?.email ?? "");
	const [phone, setPhone] = useState(initial?.phone ?? "");
	const [nif, setNif] = useState(initial?.nif ?? "");
	const [cc, setCc] = useState(initial?.cc ?? "");
	const [ccValidity, setCcValidity] = useState(initial?.ccValidity ?? "");
	const [relation, setRelation] = useState(initial?.relation ?? "");
	const [whatsAppConsent, setWhatsAppConsent] = useState(initial?.whatsAppConsent ?? false);
	const [loading, setLoading] = useState(false);
	const [error, setError] = useState<string | null>(null);

	function hasValidationErrors(): boolean {
		if (phone && !validatePhone(phone)) return true;
		if (email && !validateEmail(email)) return true;
		if (nif && !validateNif(nif)) return true;
		return false;
	}

	async function handleSubmit(e: React.SyntheticEvent<HTMLFormElement, SubmitEvent>) {
		e.preventDefault();
		if (hasValidationErrors()) {
			setError(msg.formHasErrors);
			return;
		}
		setLoading(true);
		setError(null);

		const request: CreateParentRequest = {
			name,
			email,
			phone: phone || undefined,
			nif: nif || undefined,
			cc: cc || undefined,
			ccValidity: ccValidity || undefined,
			relation,
			whatsAppConsent,
		};

		try {
			const saved = isEdit ? await updateParent(initial.id, request) : await createParent(request);
			onSave(saved);
		} catch (err) {
			setError(err instanceof Error ? err.message : t("admin.parents.form.errorSave"));
		} finally {
			setLoading(false);
		}
	}

	return (
		<AdminEntityForm
			title={isEdit ? t("admin.parents.form.titleEdit") : t("admin.parents.form.titleCreate")}
			backLabel={isEdit ? t("admin.parents.form.backCancel") : t("admin.parents.form.backToList")}
			onBack={onCancel}
			onSubmit={handleSubmit}
			submitLabel={isEdit ? t("admin.parents.form.saveEdit") : t("admin.parents.form.saveCreate")}
			loading={loading}
			error={error}
			maxWidth="max-w-2xl"
		>
			<FormSection title={t("admin.parents.form.sectionPersonal")}>
				<div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3">
					<Field
						label={t("admin.parents.form.nameLabel")}
						value={name}
						onChange={setName}
						required
					/>
					<Field
						label={t("admin.parents.form.emailLabel")}
						value={email}
						type="email"
						onChange={setEmail}
						validate={validateEmail}
						errorMessage={msg.invalidEmail}
						required
					/>
					<Field
						label={t("admin.parents.form.phoneLabel")}
						value={phone}
						onChange={setPhone}
						maxLength={9}
						digitsOnly
						validate={validatePhone}
						errorMessage={msg.invalidPhone}
					/>
					<Field
						label={t("admin.parents.form.nifLabel")}
						value={nif}
						onChange={setNif}
						maxLength={9}
						digitsOnly
						validate={validateNif}
						errorMessage={msg.invalidNif}
					/>
					<Field
						label={t("admin.parents.form.ccLabel")}
						value={cc}
						onChange={setCc}
						maxLength={13}
					/>
					<Field
						label={t("admin.parents.form.ccValidityLabel")}
						value={ccValidity}
						type="date"
						onChange={setCcValidity}
					/>
					<SelectField
						label={t("admin.parents.form.relationLabel")}
						value={relation}
						options={RELATIONS.map((r) => ({ value: r.key, label: r.label }))}
						onChange={setRelation}
						placeholder={t("admin.parents.form.relationPlaceholder")}
						required
					/>
					<CheckboxField
						label={t("admin.parents.form.whatsAppConsent")}
						checked={whatsAppConsent}
						onChange={setWhatsAppConsent}
					/>
				</div>
			</FormSection>
		</AdminEntityForm>
	);
}
