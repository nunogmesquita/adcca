import { useState } from "react";
import { isPortalStale, type PortalAthlete, updatePortalAthlete } from "@/api/parentPortal";
import {
	CcValidityWarning,
	Field,
	IdDocumentFields,
	NifField,
	PhoneField,
	SelectField,
	ZipCodeField,
} from "@/components/form";
import { EditDialog } from "@/components/ui";
import { GENDER_OPTIONS, SCHOOL_YEAR_OPTIONS } from "@/data/constants";
import { t } from "@/i18n";
import { type IdDocumentType, idDocumentOnFile, validateIdDocument } from "@/utils/idDocuments";
import {
	formProblem,
	validateNif,
	validatePhone,
	validateZipCode,
	yesterdayIso,
} from "@/utils/validation";

interface ChildEditDialogProps {
	child: PortalAthlete;
	onClose: () => void;
	onSaved: () => void;
}

/** A child's personal data, as the parent may change it. */
export function ChildEditDialog({ child, onClose, onSaved }: Readonly<ChildEditDialogProps>) {
	const [initial] = useState(() => ({
		name: child.name,
		birthDate: child.birthDate,
		gender: child.gender,
		schoolYear: child.schoolYear ?? "",
		nif: child.nif ?? "",
		cc: child.cc ?? "",
		idDocumentType: child.idDocumentType ?? ("CITIZEN_CARD" as IdDocumentType),
		ccValidity: child.ccValidity ?? "",
		address: child.address ?? "",
		zipCode: child.zipCode ?? "",
		city: child.city ?? "",
		phone: child.phone ?? "",
	}));
	const [form, setForm] = useState(initial);
	const [stale, setStale] = useState(false);
	const documentOnFile = idDocumentOnFile(child);
	const set = (field: keyof typeof form) => (value: string) =>
		setForm((f) => ({ ...f, [field]: value }));

	const problem = () =>
		formProblem(
			[form.name],
			[
				[form.phone, validatePhone],
				[form.nif, validateNif],
				[form.cc, (v) => validateIdDocument(form.idDocumentType, v, documentOnFile)],
				[form.zipCode, validateZipCode],
			],
		);

	async function save() {
		const blank = (v: string) => v.trim() || null;
		await updatePortalAthlete(child.id, {
			version: child.version,
			name: form.name,
			birthDate: form.birthDate,
			gender: form.gender,
			schoolYear: blank(form.schoolYear),
			nif: blank(form.nif),
			cc: blank(form.cc),
			idDocumentType: form.idDocumentType,
			ccValidity: blank(form.ccValidity),
			address: blank(form.address),
			zipCode: blank(form.zipCode),
			city: blank(form.city),
			phone: blank(form.phone),
		}).catch((err) => {
			setStale(isPortalStale(err));
			throw err;
		});
		onSaved();
	}

	return (
		<EditDialog
			title={t("parent.edit.editChild", { name: child.name.split(" ")[0] ?? child.name })}
			dirty={JSON.stringify(form) !== JSON.stringify(initial)}
			check={problem}
			submitDisabled={stale}
			onSave={save}
			onClose={onClose}
		>
			<div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
				<Field
					label={t("parent.fields.name")}
					value={form.name}
					onChange={set("name")}
					required
					colSpan={2}
				/>
				<Field
					label={t("parent.fields.birthDate")}
					value={form.birthDate}
					onChange={set("birthDate")}
					type="date"
					required
					max={yesterdayIso()}
					hint={t("parent.edit.birthDateHint")}
				/>
				<SelectField
					label={t("parent.fields.gender")}
					value={form.gender}
					onChange={set("gender")}
					options={GENDER_OPTIONS}
				/>
				<SelectField
					label={t("parent.fields.schoolYear")}
					value={form.schoolYear}
					onChange={set("schoolYear")}
					nullable
					options={SCHOOL_YEAR_OPTIONS}
				/>
				<PhoneField value={form.phone} onChange={set("phone")} autoComplete="tel-national" />
				<NifField value={form.nif} onChange={set("nif")} />
				<IdDocumentFields
					name="child-document"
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
				<Field
					label={t("parent.fields.address")}
					value={form.address}
					onChange={set("address")}
					colSpan={2}
				/>
				<ZipCodeField value={form.zipCode} onChange={set("zipCode")} />
				<Field label={t("parent.fields.city")} value={form.city} onChange={set("city")} />
			</div>
		</EditDialog>
	);
}
