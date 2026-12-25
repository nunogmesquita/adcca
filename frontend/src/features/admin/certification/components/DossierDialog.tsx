import { useState } from "react";
import type { CertificationTeam } from "@/api/certification";
import { CheckboxField } from "@/components/form/CheckboxField";
import { DateInput } from "@/components/form/DateInput";
import { Alert, Button, Dialog, DialogFooter } from "@/components/ui";
import { t } from "@/i18n";
import { formatDate, todayIso } from "@/utils/dateUtils";
import { dossierPdf } from "../print/certificationPdfs";
import { useMakeFile } from "../useMakeFile";

interface DossierDialogProps {
	readonly team: CertificationTeam;
	readonly season: string;
	readonly onClose: () => void;
	/** After the dossier is saved. */
	readonly onSaved: () => void;
}

/** The season's first and last day, "2026/2027" being 1 August 2026 to 31 July 2027. */
function seasonDays(season: string) {
	const year = Number(season.slice(0, 4));
	const last = `${year + 1}-07-31`;
	const today = todayIso();
	return { first: `${year}-08-01`, last: today < last ? today : last };
}

/** What goes in a team's dossier, then drawing it to look at or to keep. */
export function DossierDialog({ team, season, onClose, onSaved }: DossierDialogProps) {
	const { first, last } = seasonDays(season);
	const [from, setFrom] = useState(first);
	const [to, setTo] = useState(last);
	const [diagrams, setDiagrams] = useState(true);
	const { busy, error, preview, save } = useMakeFile(
		{ file: "DOSSIER", teamId: team.id },
		() => dossierPdf(team.id, { from, to, diagrams }),
		() => {
			onSaved();
			onClose();
		},
	);
	const badPeriod = !from || !to || to < from;
	const blocked = busy !== null || badPeriod;
	const dates = [
		{ label: t("admin.certification.dossier.from"), value: from, set: setFrom },
		{ label: t("admin.certification.dossier.to"), value: to, set: setTo },
	];
	return (
		<Dialog
			open
			onClose={() => {
				if (busy === null) onClose();
			}}
			title={t("admin.certification.dossier.title", { team: team.name })}
			description={t("admin.certification.dossier.hint")}
		>
			<div className="space-y-4">
				<fieldset className="m-0 border-0 p-0" disabled={busy !== null}>
					<legend className="text-label mb-2 text-on-surface">
						{t("admin.certification.dossier.period")}
					</legend>
					<div className="grid grid-cols-2 gap-3">
						{dates.map(({ label, value, set }) => (
							<label key={label} className="flex flex-col">
								<span className="text-label mb-1 text-on-surface-variant">{label}</span>
								<DateInput
									value={value}
									onChange={(event) => set(event.target.value)}
									className="form-input"
								/>
							</label>
						))}
					</div>
				</fieldset>
				{badPeriod && <Alert tone="warning">{t("admin.certification.dossier.badPeriod")}</Alert>}
				<CheckboxField
					label={t("admin.certification.dossier.diagrams")}
					checked={diagrams}
					onChange={setDiagrams}
					disabled={busy !== null}
				/>
				{team.dossier && (
					<p className="text-sm text-text-light">
						{t("admin.certification.dossier.replaces", {
							date: formatDate(team.dossier.savedAt),
						})}
					</p>
				)}
				{error && <Alert>{error}</Alert>}
			</div>
			<DialogFooter>
				<Button
					variant="outline"
					disabled={blocked}
					loading={busy === "preview"}
					loadingText={t("admin.certification.file.making")}
					onClick={preview}
				>
					{t("admin.certification.file.preview")}
				</Button>
				<Button
					disabled={blocked}
					loading={busy === "save"}
					loadingText={t("admin.certification.file.making")}
					onClick={save}
				>
					{t("admin.certification.file.save")}
				</Button>
			</DialogFooter>
		</Dialog>
	);
}
