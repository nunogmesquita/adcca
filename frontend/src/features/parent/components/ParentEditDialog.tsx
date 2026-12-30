import { type PortalMe, updatePortalMe } from "@/api/parentPortal";
import {
	CheckboxField,
	Field,
	IdDocumentFields,
	NifField,
	PhoneField,
	RelationField,
} from "@/components/form";
import { Alert, EditDialog } from "@/components/ui";
import { t } from "@/i18n";
import {
	idDocumentCheck,
	idDocumentDraft,
	idDocumentOnFile,
	idDocumentRequest,
} from "@/utils/idDocuments";
import { formProblem, validateNif, validatePhone } from "@/utils/validation";
import { usePortalForm } from "./usePortalForm";

interface ParentEditDialogProps {
	me: PortalMe;
	onClose: () => void;
	onSaved: () => void;
}

/** The parent's own data, every field but the sign-in email. Archived parents edit contacts only. */
export function ParentEditDialog({ me, onClose, onSaved }: Readonly<ParentEditDialogProps>) {
	const { form, change, saving, dialog } = usePortalForm(() => ({
		name: me.name,
		phone: me.phone ?? "",
		nif: me.nif ?? "",
		...idDocumentDraft(me),
		relation: me.relation,
		whatsAppConsent: me.whatsAppConsent,
	}));
	const documentOnFile = idDocumentOnFile(me);
	const identityLocked = me.archived;

	const problem = () =>
		formProblem(
			[form.name],
			[[form.phone, validatePhone], [form.nif, validateNif], idDocumentCheck(form, documentOnFile)],
		);

	async function save() {
		await saving(
			updatePortalMe({
				version: me.version,
				...form,
				...idDocumentRequest(form),
				phone: form.phone || undefined,
				nif: form.nif || undefined,
			}),
		);
		onSaved();
	}

	return (
		<EditDialog
			title={t("parent.edit.editParent")}
			check={problem}
			onSave={save}
			onClose={onClose}
			{...dialog}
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
						onChange={(name) => change({ name })}
						required
						colSpan={2}
						autoComplete="name"
					/>
				)}
				<PhoneField
					value={form.phone}
					onChange={(phone) => change({ phone })}
					autoComplete="tel-national"
				/>
				{!identityLocked && (
					<>
						<RelationField value={form.relation} onChange={(relation) => change({ relation })} />
						<NifField
							value={form.nif}
							onChange={(nif) => change({ nif })}
							hint={t("parent.edit.nifHint")}
							colSpan={2}
						/>
						<IdDocumentFields
							name="parent-document"
							value={form}
							onChange={change}
							original={documentOnFile}
							typeClassName="sm:col-span-2"
						/>
					</>
				)}
			</div>
			<div className="mt-4">
				<CheckboxField
					label={t("parent.profile.whatsApp")}
					checked={form.whatsAppConsent}
					onChange={(whatsAppConsent) => change({ whatsAppConsent })}
				/>
			</div>
		</EditDialog>
	);
}
