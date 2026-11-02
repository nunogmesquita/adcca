import { type FormEvent, useState } from "react";
import type { ClearanceRole } from "@/api/coachPhysical";
import { Field } from "@/components/form/Field";
import { SelectField } from "@/components/form/SelectField";
import { Alert, Button } from "@/components/ui";
import { t } from "@/i18n";
import { todayIso } from "@/utils/dateUtils";
import { CLEARANCE_ROLES, roleLabel } from "../physical/rtp";

interface ClearanceFormProps {
	/** Uploads the file, then records who gave the clearance. */
	readonly onSave: (input: {
		name: string;
		role: ClearanceRole;
		date: string;
		file: File;
	}) => Promise<void>;
}

const FILE_TYPES = "application/pdf,image/jpeg,image/png,image/webp";

/** Who cleared the player, with the document that proves it. */
export function ClearanceForm({ onSave }: ClearanceFormProps) {
	const [name, setName] = useState("");
	const [role, setRole] = useState<ClearanceRole>("DOCTOR");
	const [date, setDate] = useState(todayIso());
	const [file, setFile] = useState<File | null>(null);
	const [busy, setBusy] = useState(false);
	const [error, setError] = useState<string | null>(null);

	const submit = async (event: FormEvent) => {
		event.preventDefault();
		if (!name.trim() || !date || !file) {
			setError(t("coach.physical.rtp.clearanceRequired"));
			return;
		}
		setBusy(true);
		setError(null);
		try {
			await onSave({ name: name.trim(), role, date, file });
		} catch (err) {
			setError(err instanceof Error ? err.message : t("coach.physical.rtp.errorSave"));
			setBusy(false);
		}
	};

	return (
		<form onSubmit={submit} className="space-y-3">
			{error && <Alert>{error}</Alert>}
			<div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
				<Field
					label={t("coach.physical.rtp.clearanceName")}
					value={name}
					maxLength={120}
					onChange={setName}
				/>
				<SelectField
					label={t("coach.physical.rtp.clearanceRole")}
					value={role}
					options={CLEARANCE_ROLES.map((r) => ({ value: r, label: roleLabel(r) }))}
					onChange={(next) => setRole(next as ClearanceRole)}
				/>
				<Field
					label={t("coach.physical.rtp.clearanceDate")}
					type="date"
					value={date}
					onChange={setDate}
				/>
				<label className="block">
					<span className="text-label mb-1 block text-on-surface-variant">
						{t("coach.physical.rtp.clearanceFile")}
					</span>
					<input
						type="file"
						accept={FILE_TYPES}
						onChange={(e) => setFile(e.target.files?.[0] ?? null)}
						className="min-h-11 w-full text-sm text-on-surface"
					/>
				</label>
			</div>
			<Button type="submit" loading={busy} loadingText={t("common.saving")}>
				{t("coach.physical.rtp.clearanceSave")}
			</Button>
		</form>
	);
}
