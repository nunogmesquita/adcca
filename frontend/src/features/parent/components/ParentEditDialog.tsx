import { useState } from "react";
import { isPortalStale, type PortalMe, updatePortalMe } from "@/api/parentPortal";
import {
	CcValidityWarning,
	CheckboxField,
	Field,
	IdDocumentFields,
	NifField,
	PhoneField,
	SelectField,
} from "@/components/form";
import { Alert, EditDialog } from "@/components/ui";
import { RELATION_OPTIONS } from "@/data/constants";
import { t } from "@/i18n";
import { type IdDocumentType, idDocumentOnFile, validateIdDocument } from "@/utils/idDocuments";
import { formProblem, validateNif, validatePhone } from "@/utils/validation";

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
	const [stale, setStale] = useState(false);
	const documentOnFile = idDocumentOnFile(me);
	const set = (field: keyof typeof form) => (value: string) =>
		setForm((f) => ({ ...f, [field]: value }));
	const identityLocked = me.archived;

	const problem = () =>
		formProblem(
			[form.name],
			[
				[form.phone, validatePhone],
				[form.nif, validateNif],
				[form.cc, (v) => validateIdDocument(form.idDocumentType, v, documentOnFile)],
			],
		);

	async function save() {
		await updatePortalMe({
			version: me.version,
			...form,
			phone: form.phone || null,
			nif: form.nif || null,
			cc: form.cc || null,
			ccValidity: form.ccValidity || null,
		}).catch((err) => {
			setStale(isPortalStale(err));
			throw err;
		});
		onSaved();
	}

	return (
		<EditDialog
			title={t("parent.edit.editParent")}
			dirty={JSON.stringify(form) !== JSON.stringify(initial)}
			check={problem}
			submitDisabled={stale}
			onSave={save}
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
				<PhoneField value={form.phone} onChange={set("phone")} autoComplete="tel-national" />
				{!identityLocked && (
					<SelectField
						label={t("parent.fields.relation")}
						value={form.relation}
						onChange={set("relation")}
						options={RELATION_OPTIONS}
					/>
				)}
				{!identityLocked && (
					<>
						<NifField
							value={form.nif}
							onChange={set("nif")}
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
