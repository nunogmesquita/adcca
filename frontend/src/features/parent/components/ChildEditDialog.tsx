import { type PortalAthlete, updatePortalAthlete } from "@/api/parentPortal";
import {
	Field,
	GenderField,
	IdDocumentFields,
	NifField,
	PhoneField,
	SelectField,
	ZipCodeField,
} from "@/components/form";
import { EditDialog } from "@/components/ui";
import { SCHOOL_YEAR_OPTIONS } from "@/data/constants";
import { t } from "@/i18n";
import {
	idDocumentCheck,
	idDocumentDraft,
	idDocumentOnFile,
	idDocumentRequest,
} from "@/utils/idDocuments";
import {
	formProblem,
	validateNif,
	validatePhone,
	validateZipCode,
	yesterdayIso,
} from "@/utils/validation";
import { usePortalForm } from "./usePortalForm";

interface ChildEditDialogProps {
	child: PortalAthlete;
	onClose: () => void;
	onSaved: () => void;
}

/** A child's personal data, as the parent may change it. */
export function ChildEditDialog({ child, onClose, onSaved }: Readonly<ChildEditDialogProps>) {
	const { form, change, saving, dialog } = usePortalForm(() => ({
		name: child.name,
		birthDate: child.birthDate,
		gender: child.gender,
		schoolYear: child.schoolYear ?? "",
		nif: child.nif ?? "",
		...idDocumentDraft(child),
		address: child.address ?? "",
		zipCode: child.zipCode ?? "",
		city: child.city ?? "",
		phone: child.phone ?? "",
	}));
	const documentOnFile = idDocumentOnFile(child);

	const problem = () =>
		formProblem(
			[form.name, form.birthDate],
			[
				[form.phone, validatePhone],
				[form.nif, validateNif],
				idDocumentCheck(form, documentOnFile),
				[form.zipCode, validateZipCode],
			],
		);

	async function save() {
		const filled = (text: string) => text.trim() || undefined;
		await saving(
			updatePortalAthlete(child.id, {
				version: child.version,
				name: form.name,
				birthDate: form.birthDate,
				gender: form.gender,
				schoolYear: filled(form.schoolYear),
				nif: filled(form.nif),
				...idDocumentRequest(form),
				address: filled(form.address),
				zipCode: filled(form.zipCode),
				city: filled(form.city),
				phone: filled(form.phone),
			}),
		);
		onSaved();
	}

	return (
		<EditDialog
			title={t("parent.edit.editChild", { name: child.name.split(" ")[0] ?? child.name })}
			check={problem}
			onSave={save}
			onClose={onClose}
			{...dialog}
		>
			<div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
				<Field
					label={t("parent.fields.name")}
					value={form.name}
					onChange={(name) => change({ name })}
					required
					colSpan={2}
				/>
				<Field
					label={t("parent.fields.birthDate")}
					value={form.birthDate}
					onChange={(birthDate) => change({ birthDate })}
					type="date"
					required
					max={yesterdayIso()}
					hint={t("parent.edit.birthDateHint")}
				/>
				<GenderField value={form.gender} onChange={(gender) => change({ gender })} />
				<SelectField
					label={t("parent.fields.schoolYear")}
					value={form.schoolYear}
					onChange={(schoolYear) => change({ schoolYear })}
					nullable
					options={SCHOOL_YEAR_OPTIONS}
				/>
				<PhoneField
					value={form.phone}
					onChange={(phone) => change({ phone })}
					autoComplete="tel-national"
				/>
				<NifField value={form.nif} onChange={(nif) => change({ nif })} />
				<IdDocumentFields
					name="child-document"
					value={form}
					onChange={change}
					original={documentOnFile}
					typeClassName="sm:col-span-2"
				/>
				<Field
					label={t("parent.fields.address")}
					value={form.address}
					onChange={(address) => change({ address })}
					colSpan={2}
				/>
				<ZipCodeField value={form.zipCode} onChange={(zipCode) => change({ zipCode })} />
				<Field
					label={t("parent.fields.city")}
					value={form.city}
					onChange={(city) => change({ city })}
				/>
			</div>
		</EditDialog>
	);
}
