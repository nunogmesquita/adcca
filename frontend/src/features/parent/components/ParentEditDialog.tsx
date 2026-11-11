import { useState } from "react";
import { type PortalMe, updatePortalMe } from "@/api/parentPortal";
import { CcValidityWarning, CheckboxField, Field, SelectField } from "@/components/form";
import { Alert, EditDialog } from "@/components/ui";
import { t } from "@/i18n";
import {
	validationMessages as msg,
	validateCc,
	validateNif,
	validatePhone,
	validateZipCode,
} from "@/utils/validation";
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
		ccValidity: me.ccValidity ?? "",
		address: me.address ?? "",
		postalCode: me.postalCode ?? "",
		city: me.city ?? "",
		relation: me.relation,
		whatsAppConsent: me.whatsAppConsent,
	}));
	const [form, setForm] = useState(initial);
	const [invalid, setInvalid] = useState(false);
	const save = useSaveState();
	const set = (field: keyof typeof form) => (value: string) =>
		setForm((f) => ({ ...f, [field]: value }));
	const identityLocked = me.archived;

	async function submit(): Promise<boolean> {
		const checks: [string, (v: string) => boolean][] = [
			[form.phone, validatePhone],
			[form.nif, validateNif],
			[form.cc, validateCc],
			[form.postalCode, validateZipCode],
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
				ccValidity: form.ccValidity || null,
				address: form.address || null,
				postalCode: form.postalCode || null,
				city: form.city || null,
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
						<Field
							label={t("parent.fields.cc")}
							value={form.cc}
							onChange={set("cc")}
							maxLength={13}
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
					</>
				)}
				<Field
					label={t("parent.fields.address")}
					value={form.address}
					onChange={set("address")}
					autoComplete="street-address"
					colSpan={2}
				/>
				<Field
					label={t("parent.fields.postalCode")}
					value={form.postalCode}
					onChange={set("postalCode")}
					maxLength={8}
					validate={validateZipCode}
					errorMessage={msg.invalidZipCode}
					autoComplete="postal-code"
				/>
				<Field label={t("parent.fields.city")} value={form.city} onChange={set("city")} />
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
