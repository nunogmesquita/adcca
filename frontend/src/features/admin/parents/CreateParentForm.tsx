import type React from "react";
import { useState } from "react";
import { createParent, type ParentDetail, type SaveParentRequest } from "@/api/parents";
import {
	CheckboxField,
	Field,
	FileField,
	FormSection,
	IdDocumentFields,
	SelectField,
} from "@/components/form";
import { Alert } from "@/components/ui";
import { RELATIONS } from "@/data/constants.ts";
import { AdminEntityForm } from "@/features/admin/shared/AdminEntityForm";
import { uploadStagedDocuments } from "@/features/admin/shared/uploadStagedDocuments";
import { t } from "@/i18n";
import { errorMessage } from "@/utils/errorMessage";
import { type IdDocumentType, validateIdDocument } from "@/utils/idDocuments";
import {
	validationMessages as msg,
	validateEmail,
	validateNif,
	validatePhone,
} from "@/utils/validation";

interface CreateParentFormProps {
	onSave: (saved: ParentDetail) => void;
	onCancel: () => void;
}

export function CreateParentForm({ onSave, onCancel }: Readonly<CreateParentFormProps>) {
	const [name, setName] = useState("");
	const [email, setEmail] = useState("");
	const [phone, setPhone] = useState("");
	const [nif, setNif] = useState("");
	const [cc, setCc] = useState("");
	const [idDocumentType, setIdDocumentType] = useState<IdDocumentType>("CITIZEN_CARD");
	const [ccValidity, setCcValidity] = useState("");
	const [relation, setRelation] = useState("");
	const [whatsAppConsent, setWhatsAppConsent] = useState(false);
	const [ccFile, setCcFile] = useState<File | undefined>();
	const [createdWithoutCc, setCreatedWithoutCc] = useState<ParentDetail | null>(null);
	const [loading, setLoading] = useState(false);
	const [error, setError] = useState<string | null>(null);

	function hasValidationErrors(): boolean {
		if (phone && !validatePhone(phone)) return true;
		if (email && !validateEmail(email)) return true;
		if (nif && !validateNif(nif)) return true;
		if (cc && !validateIdDocument(idDocumentType, cc)) return true;
		return false;
	}

	async function handleSubmit(e: React.SyntheticEvent<HTMLFormElement, SubmitEvent>) {
		e.preventDefault();
		// The guardian exists but the CC did not go up: the button now opens them instead.
		if (createdWithoutCc) {
			onSave(createdWithoutCc);
			return;
		}
		if (hasValidationErrors()) {
			setError(msg.formHasErrors);
			return;
		}
		setLoading(true);
		setError(null);

		const request: SaveParentRequest = {
			name,
			email,
			phone: phone || undefined,
			nif: nif || undefined,
			cc: cc || undefined,
			idDocumentType,
			ccValidity: ccValidity || undefined,
			relation,
			whatsAppConsent,
		};

		try {
			const saved = await createParent(request);
			const failed = ccFile
				? await uploadStagedDocuments("PARENT", saved.id, { CITIZEN_CARD: ccFile })
				: [];
			if (failed.length === 0) onSave(saved);
			else setCreatedWithoutCc(saved);
		} catch (err) {
			setError(errorMessage(err, t("admin.parents.form.errorSave")));
		} finally {
			setLoading(false);
		}
	}

	return (
		<AdminEntityForm
			title={t("admin.parents.form.titleCreate")}
			backLabel={t("admin.parents.form.backToList")}
			onBack={onCancel}
			onSubmit={handleSubmit}
			submitLabel={t(
				createdWithoutCc ? "admin.shared.stagedCc.openRecord" : "admin.parents.form.saveCreate",
			)}
			loading={loading}
			error={error}
			maxWidth="max-w-2xl"
		>
			{createdWithoutCc && (
				<Alert tone="warning" className="mb-6">
					{t("admin.shared.stagedCc.partialFailure", {
						documents: t("admin.shared.stagedCc.parent"),
					})}
				</Alert>
			)}
			<fieldset
				disabled={createdWithoutCc !== null}
				className={createdWithoutCc ? "opacity-60" : ""}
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
						<IdDocumentFields
							name="parent-document"
							type={idDocumentType}
							number={cc}
							onTypeChange={setIdDocumentType}
							onNumberChange={setCc}
							typeClassName="sm:col-span-2 lg:col-span-3"
						/>
						<Field
							label={t("components.idDocument.validityLabel")}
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
					<div className="mt-4">
						<FileField
							kind="document"
							label={t("admin.shared.stagedCc.parent")}
							file={ccFile}
							disabled={createdWithoutCc !== null}
							onPick={setCcFile}
							onRemove={() => setCcFile(undefined)}
						/>
					</div>
				</FormSection>
			</fieldset>
		</AdminEntityForm>
	);
}
