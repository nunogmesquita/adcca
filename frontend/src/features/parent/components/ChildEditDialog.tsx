import { useState } from "react";
import { type PortalAthlete, updatePortalAthlete } from "@/api/parentPortal";
import { SelectField } from "@/components/form";
import { Alert, Button, Dialog, DialogFooter } from "@/components/ui";
import { SCHOOL_YEARS } from "@/data/constants";
import { t } from "@/i18n";
import { PortalField } from "./PortalField";
import { useSaveState } from "./useSaveState";

interface ChildEditDialogProps {
	child: PortalAthlete;
	onClose: () => void;
	onSaved: () => void;
}

/** A child's personal data, as the parent may change it. */
export function ChildEditDialog({ child, onClose, onSaved }: Readonly<ChildEditDialogProps>) {
	const [form, setForm] = useState({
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
	});
	const save = useSaveState();
	const set = (field: keyof typeof form) => (value: string) =>
		setForm((f) => ({ ...f, [field]: value }));

	async function submit() {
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
	}

	return (
		<Dialog
			open
			onClose={onClose}
			title={t("parent.edit.editChild", { name: child.name.split(" ")[0] ?? child.name })}
		>
			<form
				className="space-y-4"
				onSubmit={(e) => {
					e.preventDefault();
					void submit();
				}}
			>
				<PortalField
					label={t("parent.fields.name")}
					value={form.name}
					onChange={set("name")}
					optional={false}
				/>
				<div className="grid grid-cols-2 gap-3">
					<PortalField
						label={t("parent.fields.birthDate")}
						value={form.birthDate}
						onChange={set("birthDate")}
						type="date"
						optional={false}
						hint={t("parent.edit.birthDateHint")}
					/>
					<SelectField
						label={t("parent.fields.gender")}
						value={form.gender}
						onChange={set("gender")}
						options={[
							{ value: "M", label: t("parent.edit.genderM") },
							{ value: "F", label: t("parent.edit.genderF") },
						]}
					/>
				</div>
				<SelectField
					label={t("parent.fields.schoolYear")}
					value={form.schoolYear}
					onChange={set("schoolYear")}
					nullable
					options={SCHOOL_YEARS.map((y) => ({ value: y.key, label: y.label }))}
				/>
				<div className="grid grid-cols-2 gap-3">
					<PortalField
						label={t("parent.fields.nif")}
						value={form.nif}
						onChange={set("nif")}
						inputMode="numeric"
					/>
					<PortalField
						label={t("parent.fields.phone")}
						value={form.phone}
						onChange={set("phone")}
						type="tel"
					/>
				</div>
				<div className="grid grid-cols-2 gap-3">
					<PortalField label={t("parent.fields.cc")} value={form.cc} onChange={set("cc")} />
					<PortalField
						label={t("parent.fields.ccValidity")}
						value={form.ccValidity}
						onChange={set("ccValidity")}
						type="date"
					/>
				</div>
				<PortalField
					label={t("parent.fields.address")}
					value={form.address}
					onChange={set("address")}
				/>
				<div className="grid grid-cols-[8rem_1fr] gap-3">
					<PortalField
						label={t("parent.fields.zipCode")}
						value={form.zipCode}
						onChange={set("zipCode")}
					/>
					<PortalField label={t("parent.fields.city")} value={form.city} onChange={set("city")} />
				</div>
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
