import { useState } from "react";
import { type PortalAthlete, updatePortalAthlete } from "@/api/parentPortal";
import { CcValidityWarning, Field, SelectField } from "@/components/form";
import { EditDialog } from "@/components/ui";
import { SCHOOL_YEARS } from "@/data/constants";
import { t } from "@/i18n";
import {
	CC_MAX_LENGTH,
	validationMessages as msg,
	validateCc,
	validateNif,
	validatePhone,
	validateZipCode,
	yesterdayIso,
} from "@/utils/validation";
import { useSaveState } from "./useSaveState";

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
		ccValidity: child.ccValidity ?? "",
		address: child.address ?? "",
		zipCode: child.zipCode ?? "",
		city: child.city ?? "",
		phone: child.phone ?? "",
	}));
	const [form, setForm] = useState(initial);
	const [invalid, setInvalid] = useState(false);
	const save = useSaveState();
	const set = (field: keyof typeof form) => (value: string) =>
		setForm((f) => ({ ...f, [field]: value }));

	async function submit(): Promise<boolean> {
		const checks: [string, (v: string) => boolean][] = [
			[form.phone, validatePhone],
			[form.nif, validateNif],
			[form.cc, validateCc],
			[form.zipCode, validateZipCode],
		];
		const hasErrors = !form.name.trim() || checks.some(([v, ok]) => v && !ok(v));
		setInvalid(hasErrors);
		if (hasErrors) return false;
		const blank = (v: string) => v.trim() || null;
		const ok = await save.run(() =>
			updatePortalAthlete(child.id, {
				version: child.version,
				name: form.name,
				birthDate: form.birthDate,
				gender: form.gender,
				schoolYear: blank(form.schoolYear),
				nif: blank(form.nif),
				cc: blank(form.cc),
				ccValidity: blank(form.ccValidity),
				address: blank(form.address),
				zipCode: blank(form.zipCode),
				city: blank(form.city),
				phone: blank(form.phone),
			}),
		);
		if (ok) onSaved();
		return ok;
	}

	return (
		<EditDialog
			open
			title={t("parent.edit.editChild", { name: child.name.split(" ")[0] ?? child.name })}
			dirty={JSON.stringify(form) !== JSON.stringify(initial)}
			error={invalid ? msg.formHasErrors : save.error}
			saveDisabled={save.stale}
			onSave={submit}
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
					options={[
						{ value: "M", label: t("data.genders.M") },
						{ value: "F", label: t("data.genders.F") },
					]}
				/>
				<SelectField
					label={t("parent.fields.schoolYear")}
					value={form.schoolYear}
					onChange={set("schoolYear")}
					nullable
					options={SCHOOL_YEARS.map((y) => ({ value: y.key, label: y.label }))}
				/>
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
				<Field
					label={t("parent.fields.nif")}
					value={form.nif}
					onChange={set("nif")}
					digitsOnly
					maxLength={9}
					validate={validateNif}
					errorMessage={msg.invalidNif}
				/>
				<Field
					label={t("parent.fields.cc")}
					value={form.cc}
					onChange={set("cc")}
					maxLength={CC_MAX_LENGTH}
					validate={validateCc}
					errorMessage={msg.invalidCc}
				/>
				<div>
					<Field
						label={t("parent.fields.ccValidity")}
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
				<Field
					label={t("parent.fields.zipCode")}
					value={form.zipCode}
					onChange={set("zipCode")}
					zipCode
					validate={validateZipCode}
					errorMessage={msg.invalidZipCode}
				/>
				<Field label={t("parent.fields.city")} value={form.city} onChange={set("city")} />
			</div>
		</EditDialog>
	);
}
