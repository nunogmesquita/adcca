import { useState } from "react";
import { type PortalMe, updatePortalMe } from "@/api/parentPortal";
import {
	CcValidityWarning,
	CheckboxField,
	Field,
	IdDocumentFields,
	SelectField,
} from "@/components/form";
import { Alert, EditDialog } from "@/components/ui";
import { t } from "@/i18n";
import { type IdDocumentType, validateIdDocument } from "@/utils/idDocuments";
import { validationMessages as msg, validateNif, validatePhone } from "@/utils/validation";
import { useSaveState } from "./useSaveState";

const RELATIONS = ["PAI", "MAE", "TUTOR", "OUTRO"] as const;

interface ParentEditDialogProps {
	me: PortalMe;
	onClose: () => void;
	onSaved: () => void;
}

/** The parent's own data, every field but the sign-in email. Archived parents edit contacts only. */
export function ParentEditDialog({ me, onClose, onSaved }: Readonly<ParentEditDialogProps>) {
	const [initial] = useState(() => ({
		name: me.name,
		phone: me.phone ?? "",
		nif: me.nif ?? "",
		cc: me.cc ?? "",
		idDocumentType: me.idDocumentType ?? ("CITIZEN_CARD" as IdDocumentType),
		ccValidity: me.ccValidity ?? "",
		relation: me.relation,
		whatsAppConsent: me.whatsAppConsent,
	}));
	const [form, setForm] = useState(initial);
	const [invalid, setInvalid] = useState(false);
	const save = useSaveState();
	const documentOnFile = me.cc
		? { type: me.idDocumentType ?? "CITIZEN_CARD", number: me.cc }
		: null;
	const set = (field: keyof typeof form) => (value: string) =>
		setForm((f) => ({ ...f, [field]: value }));
	const identityLocked = me.archived;

	async function submit(): Promise<boolean> {
		const checks: [string, (v: string) => boolean][] = [
			[form.phone, validatePhone],
			[form.nif, validateNif],
			[form.cc, (v) => validateIdDocument(form.idDocumentType, v, documentOnFile)],
		];
		const hasErrors = !form.name.trim() || checks.some(([v, ok]) => v && !ok(v));
		setInvalid(hasErrors);
		if (hasErrors) return false;
		const ok = await save.run(() =>
			updatePortalMe({
				version: me.version,
				...form,
				phone: form.phone || null,
				nif: form.nif || null,
				cc: form.cc || null,
				idDocumentType: form.idDocumentType,
				ccValidity: form.ccValidity || null,
			}),
		);
		if (ok) onSaved();
		return ok;
	}

	return (
		<EditDialog
			open
			title={t("parent.edit.editParent")}
			dirty={JSON.stringify(form) !== JSON.stringify(initial)}
			error={invalid ? msg.formHasErrors : save.error}
			saveDisabled={save.stale}
			onSave={submit}
			onClose={onClose}
		>
			{identityLocked && (
				<Alert tone="info" className="mb-4">
					{t("parent.edit.archivedContactsOnly")}
				</Alert>
			)}
			<div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
				{!identityLocked && (
					<Field
						label={t("parent.fields.name")}
						value={form.name}
						onChange={set("name")}
						required
						colSpan={2}
						autoComplete="name"
					/>
				)}
				<Field
					label={t("parent.fields.phone")}
					value={form.phone}
					onChange={set("phone")}
					digitsOnly
					maxLength={9}
					validate={validatePhone}
					errorMessage={msg.invalidPhone}
					autoComplete="tel-national"
				/>
				{!identityLocked && (
					<SelectField
						label={t("parent.fields.relation")}
						value={form.relation}
						onChange={set("relation")}
						options={RELATIONS.map((r) => ({
							value: r,
							label: t(`data.relations.${r}`),
						}))}
					/>
				)}
				{!identityLocked && (
					<>
						<Field
							label={t("parent.fields.nif")}
							value={form.nif}
							onChange={set("nif")}
							digitsOnly
							maxLength={9}
							validate={validateNif}
							errorMessage={msg.invalidNif}
							hint={t("parent.edit.nifHint")}
							colSpan={2}
						/>
						<IdDocumentFields
							name="parent-document"
							type={form.idDocumentType}
							number={form.cc}
							onTypeChange={(idDocumentType) => setForm((f) => ({ ...f, idDocumentType }))}
							onNumberChange={set("cc")}
							original={documentOnFile}
							typeClassName="sm:col-span-2"
						/>
						<div>
							<Field
								label={t("components.idDocument.validityLabel")}
								value={form.ccValidity}
								onChange={set("ccValidity")}
								type="date"
							/>
							<CcValidityWarning ccValidity={form.ccValidity || null} />
						</div>
					</>
				)}
			</div>
			<div className="mt-4">
				<CheckboxField
					label={t("parent.profile.whatsApp")}
					checked={form.whatsAppConsent}
					onChange={(checked) => setForm((f) => ({ ...f, whatsAppConsent: checked }))}
				/>
			</div>
		</EditDialog>
	);
}
