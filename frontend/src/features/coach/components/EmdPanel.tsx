import { type FormEvent, useEffect, useState } from "react";
import { type Emd, fetchEmd, saveEmd } from "@/api/coachPhysical";
import { Field } from "@/components/form/Field";
import { SelectField } from "@/components/form/SelectField";
import { Alert, Badge, Button } from "@/components/ui";
import { t } from "@/i18n";
import { formatDate } from "@/utils/dateUtils";
import { emdLabel } from "../physical/rtp";
import { EmdBadge } from "./EmdBadge";

interface EmdPanelProps {
	readonly athleteId: string;
	readonly canEdit: boolean;
}

const FIT = "FIT";
const NOT_FIT = "NOT_FIT";

/** The exame médico-desportivo: its expiry and verdict, and nothing medical. */
export function EmdPanel({ athleteId, canEdit }: EmdPanelProps) {
	const [emd, setEmd] = useState<Emd | null>(null);
	const [expiresOn, setExpiresOn] = useState("");
	const [verdict, setVerdict] = useState(FIT);
	const [busy, setBusy] = useState(false);
	const [saved, setSaved] = useState(false);
	const [error, setError] = useState<string | null>(null);

	useEffect(() => {
		let current = true;
		fetchEmd(athleteId)
			.then((loaded) => {
				if (!current) return;
				setEmd(loaded);
				setExpiresOn(loaded.expiresOn ?? "");
				setVerdict(loaded.fit === false ? NOT_FIT : FIT);
			})
			.catch((err) => {
				if (current)
					setError(err instanceof Error ? err.message : t("coach.physical.emd.errorLoad"));
			});
		return () => {
			current = false;
		};
	}, [athleteId]);

	if (error && !emd) return <Alert>{error}</Alert>;
	if (!emd?.applies) return null;

	const submit = async (event: FormEvent) => {
		event.preventDefault();
		if (!expiresOn) {
			setError(t("coach.physical.emd.required"));
			return;
		}
		setBusy(true);
		setError(null);
		try {
			setEmd(await saveEmd(athleteId, { expiresOn, fit: verdict === FIT }));
			setSaved(true);
		} catch (err) {
			setError(err instanceof Error ? err.message : t("coach.physical.emd.errorSave"));
		} finally {
			setBusy(false);
		}
	};

	return (
		<section aria-label={t("coach.physical.emd.title")} className="space-y-3">
			<div className="flex flex-wrap items-center gap-2">
				<h2 className="text-base font-semibold text-on-surface">{t("coach.physical.emd.title")}</h2>
				{emd.status === "VALID" ? (
					<Badge variant="green">{emdLabel("VALID")}</Badge>
				) : (
					<EmdBadge status={emd.status} />
				)}
			</div>
			{!canEdit && emd.expiresOn && (
				<p className="text-sm text-text-light">
					{t("coach.physical.emd.expiresOn")}: {formatDate(emd.expiresOn)}
				</p>
			)}
			{error && <Alert>{error}</Alert>}
			{canEdit && (
				<form onSubmit={submit} className="max-w-xl space-y-3">
					<div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
						<Field
							label={t("coach.physical.emd.expiresOn")}
							type="date"
							value={expiresOn}
							onChange={(next) => {
								setExpiresOn(next);
								setSaved(false);
							}}
						/>
						<SelectField
							label={t("coach.physical.emd.verdict")}
							value={verdict}
							options={[
								{ value: FIT, label: t("coach.physical.emd.fit") },
								{ value: NOT_FIT, label: t("coach.physical.emd.notFit") },
							]}
							onChange={(next) => {
								setVerdict(next);
								setSaved(false);
							}}
						/>
					</div>
					<div className="flex items-center gap-3">
						<Button type="submit" variant="outline" loading={busy} loadingText={t("common.saving")}>
							{t("coach.physical.emd.save")}
						</Button>
						<p role="status" className="text-sm text-text-light">
							{saved ? t("coach.physical.emd.saved") : ""}
						</p>
					</div>
				</form>
			)}
		</section>
	);
}
