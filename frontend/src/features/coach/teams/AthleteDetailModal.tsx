import type React from "react";
import { useState } from "react";
import {
	type ClinicalStatusUpdate,
	type SquadAthlete,
	updateClinicalStatus,
} from "@/api/coachTeams";
import { Field } from "@/components/form/Field";
import { SelectField } from "@/components/form/SelectField";
import { Alert } from "@/components/ui/Alert";
import { Avatar } from "@/components/ui/Avatar";
import { Button } from "@/components/ui/Button";
import { Dialog, DialogFooter } from "@/components/ui/Dialog";
import { t } from "@/i18n";
import { formatDate } from "@/utils/dateUtils";
import { initials } from "@/utils/initials";
import { positionLabel } from "@/utils/playerPosition";
import { RosterEntryForm } from "../components/RosterEntryForm";

const INJURY_MAX = 500;
const NOTES_MAX = 2000;

interface AthleteDetailModalProps {
	sport: string;
	/** False below the age where positions matter. */
	showPositions?: boolean;
	athlete: SquadAthlete;
	teamId: string;
	onClose: () => void;
	onUpdated: (updated: SquadAthlete) => void;
	/** The number or position changed; the dialog stays open on the updated player. */
	onRosterEntrySaved: (updated: SquadAthlete) => void;
}

export function AthleteDetailModal({
	sport,
	showPositions = true,
	athlete,
	teamId,
	onClose,
	onUpdated,
	onRosterEntrySaved,
}: Readonly<AthleteDetailModalProps>) {
	const [status, setStatus] = useState<ClinicalStatusUpdate["status"]>(
		athlete.clinicalStatus?.status ?? "AVAILABLE",
	);
	const [injuryDescription, setInjuryDescription] = useState(
		athlete.clinicalStatus?.injuryDescription ?? "",
	);
	const [expectedReturn, setExpectedReturn] = useState(
		athlete.clinicalStatus?.expectedReturn ?? "",
	);
	const [notes, setNotes] = useState(athlete.clinicalStatus?.notes ?? "");
	const [saving, setSaving] = useState(false);
	const [error, setError] = useState<string | null>(null);

	const detailed = athlete.physicalConsent;
	const showInjuryFields = detailed && (status === "INJURED" || status === "RECOVERING");

	const handleSubmit = async (e: React.SyntheticEvent) => {
		e.preventDefault();
		setSaving(true);
		setError(null);
		try {
			const data: ClinicalStatusUpdate = {
				status,
				injuryDescription: showInjuryFields ? injuryDescription || null : null,
				expectedReturn: showInjuryFields && expectedReturn ? expectedReturn : null,
				notes: detailed ? notes || null : null,
			};
			const updated = await updateClinicalStatus(teamId, athlete.athleteId, data);
			onUpdated(updated);
		} catch (err) {
			setError(err instanceof Error ? err.message : t("coach.athleteModal.saveError"));
		} finally {
			setSaving(false);
		}
	};

	return (
		<Dialog open={true} onClose={onClose} title={athlete.name} maxWidth="max-w-lg">
			{/* Header */}
			<div className="flex items-center gap-4">
				<Avatar
					initial={initials(athlete.name)}
					photoUrl={athlete.photoUrl}
					alt={athlete.name}
					size="md"
					className="h-14 w-14 text-lg"
				/>
				<p className="text-sm text-text-light">
					{athlete.jerseyNumber != null && `#${athlete.jerseyNumber} · `}
					{athlete.position && `${positionLabel(athlete.position)} · `}
					{genderLabel(athlete.gender)}
				</p>
			</div>

			{/* Basic info */}
			<div className="mt-5 grid grid-cols-2 gap-3 rounded-lg bg-surface-dim p-4 text-sm">
				<InfoItem label={t("coach.athleteModal.birthDate")} value={formatDate(athlete.birthDate)} />
				<InfoItem
					label={t("coach.athleteModal.height")}
					value={athlete.height ? t("common.units.cm", { value: String(athlete.height) }) : "—"}
				/>
				<InfoItem
					label={t("coach.athleteModal.weight")}
					value={athlete.weight ? t("common.units.kg", { value: String(athlete.weight) }) : "—"}
				/>
			</div>

			<div className="mt-5">
				<RosterEntryForm
					sport={sport}
					showPositions={showPositions}
					key={`${athlete.jerseyNumber}-${athlete.position}`}
					athlete={athlete}
					teamId={teamId}
					onSaved={onRosterEntrySaved}
				/>
			</div>

			{/* Clinical status form */}
			<form onSubmit={handleSubmit} className="mt-5">
				<h4 className="text-sm font-semibold text-on-surface">
					{t("coach.athleteModal.clinicalStatusTitle")}
				</h4>

				{error && <Alert className="mt-2">{error}</Alert>}

				<div className="mt-3 space-y-3">
					<SelectField
						label={t("coach.clinicalStatus.statusLabel")}
						value={status}
						onChange={(value) => setStatus(value as ClinicalStatusUpdate["status"])}
						options={[
							{ value: "AVAILABLE", label: t("coach.clinicalStatus.available") },
							{
								value: "INJURED",
								label: t(
									detailed ? "coach.clinicalStatus.injured" : "coach.clinicalStatus.unavailable",
								),
							},
						]}
					/>

					{showInjuryFields && (
						<>
							<Field
								label={t("coach.clinicalStatus.injuryDescription")}
								value={injuryDescription}
								onChange={setInjuryDescription}
								maxLength={INJURY_MAX}
								placeholder={t("coach.clinicalStatus.injuryPlaceholder")}
							/>
							<Field
								label={t("coach.clinicalStatus.expectedReturn")}
								type="date"
								value={expectedReturn}
								onChange={setExpectedReturn}
							/>
						</>
					)}

					{detailed ? (
						<label className="block">
							<span className="text-label mb-1 block text-on-surface-variant">
								{t("coach.clinicalStatus.notes")}
							</span>
							<textarea
								value={notes}
								onChange={(e) => setNotes(e.target.value)}
								rows={3}
								maxLength={NOTES_MAX}
								className="form-input resize-none"
								placeholder={t("coach.clinicalStatus.notesPlaceholder")}
							/>
						</label>
					) : (
						<p className="text-xs text-text-light">{t("coach.clinicalStatus.noConsent")}</p>
					)}
				</div>

				<DialogFooter>
					<Button type="button" variant="outline" onClick={onClose}>
						{t("coach.clinicalStatus.close")}
					</Button>
					<Button type="submit" loading={saving} loadingText={t("common.saving")} disabled={saving}>
						{t("coach.clinicalStatus.save")}
					</Button>
				</DialogFooter>
			</form>
		</Dialog>
	);
}

// --- Helpers ---

function InfoItem({ label, value }: Readonly<{ label: string; value: string }>) {
	return (
		<div>
			<p className="text-xs text-text-light">{label}</p>
			<p className="font-medium text-on-surface">{value}</p>
		</div>
	);
}

function genderLabel(gender: string): string {
	if (gender === "M") return t("coach.athleteModal.male");
	if (gender === "F") return t("coach.athleteModal.female");
	return "—";
}
