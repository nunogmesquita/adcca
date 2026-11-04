import { useState } from "react";
import { type PortalMe, updatePortalMe } from "@/api/parentPortal";
import { CheckboxField, SelectField } from "@/components/form";
import { Alert, Button, Dialog, DialogFooter } from "@/components/ui";
import { t } from "@/i18n";
import { PortalField } from "./PortalField";
import { useSaveState } from "./useSaveState";

const RELATIONS = ["PAI", "MAE", "TUTOR", "OUTRO"] as const;

interface ParentEditDialogProps {
	me: PortalMe;
	onClose: () => void;
	onSaved: () => void;
}

/** The parent's own data, every field but the sign-in email. Archived parents edit contacts only. */
export function ParentEditDialog({ me, onClose, onSaved }: Readonly<ParentEditDialogProps>) {
	const [form, setForm] = useState({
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
	});
	const save = useSaveState();
	const set = (field: keyof typeof form) => (value: string) =>
		setForm((f) => ({ ...f, [field]: value }));
	const identityLocked = me.archived;

	async function submit() {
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
	}

	return (
		<Dialog open onClose={onClose} title={t("parent.edit.editParent")}>
			<form
				className="space-y-4"
				onSubmit={(e) => {
					e.preventDefault();
					void submit();
				}}
			>
				{identityLocked && <Alert tone="info">{t("parent.edit.archivedContactsOnly")}</Alert>}
				{!identityLocked && (
					<PortalField
						label={t("parent.fields.name")}
						value={form.name}
						onChange={set("name")}
						optional={false}
					/>
				)}
				<div className="grid grid-cols-2 gap-3">
					<PortalField
						label={t("parent.fields.phone")}
						value={form.phone}
						onChange={set("phone")}
						type="tel"
						inputMode="tel"
						autoComplete="tel"
					/>
					{!identityLocked && (
						<SelectField
							label={t("parent.fields.relation")}
							value={form.relation}
							onChange={set("relation")}
							options={RELATIONS.map((r) => ({
								value: r,
								label: t(`parent.profile.relations.${r}`),
							}))}
						/>
					)}
				</div>
				{!identityLocked && (
					<>
						<PortalField
							label={t("parent.fields.nif")}
							value={form.nif}
							onChange={set("nif")}
							inputMode="numeric"
							hint={t("parent.edit.nifHint")}
						/>
						<div className="grid grid-cols-2 gap-3">
							<PortalField label={t("parent.fields.cc")} value={form.cc} onChange={set("cc")} />
							<PortalField
								label={t("parent.fields.ccValidity")}
								value={form.ccValidity}
								onChange={set("ccValidity")}
								type="date"
							/>
						</div>
					</>
				)}
				<PortalField
					label={t("parent.fields.address")}
					value={form.address}
					onChange={set("address")}
					autoComplete="street-address"
				/>
				<div className="grid grid-cols-[8rem_1fr] gap-3">
					<PortalField
						label={t("parent.fields.postalCode")}
						value={form.postalCode}
						onChange={set("postalCode")}
						autoComplete="postal-code"
					/>
					<PortalField label={t("parent.fields.city")} value={form.city} onChange={set("city")} />
				</div>
				<CheckboxField
					label={t("parent.profile.whatsApp")}
					checked={form.whatsAppConsent}
					onChange={(checked) => setForm((f) => ({ ...f, whatsAppConsent: checked }))}
				/>
				{save.error && <Alert>{save.error}</Alert>}
				<DialogFooter>
					<Button variant="outline" type="button" onClick={onClose}>
						{t("parent.edit.cancel")}
					</Button>
					<Button
						type="submit"
						loading={save.busy}
						loadingText={t("parent.edit.saving")}
						disabled={save.stale}
					>
						{t("parent.edit.save")}
					</Button>
				</DialogFooter>
			</form>
		</Dialog>
	);
}
