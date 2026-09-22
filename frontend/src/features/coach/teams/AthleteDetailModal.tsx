import type React from "react";
import { useState } from "react";
import {
	type ClinicalStatusUpdate,
	type SquadAthlete,
	updateClinicalStatus,
} from "@/api/coachTeams";
import { Avatar } from "@/components/ui/Avatar";
import { Button } from "@/components/ui/Button";
import { Dialog, DialogFooter } from "@/components/ui/Dialog";
import { t } from "@/i18n";
import { initials } from "@/utils/initials";

interface AthleteDetailModalProps {
	athlete: SquadAthlete;
	teamId: string;
	onClose: () => void;
	onUpdated: (updated: SquadAthlete) => void;
}

export function AthleteDetailModal({
	athlete,
	teamId,
	onClose,
	onUpdated,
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

	const showInjuryFields = status === "INJURED" || status === "RECOVERING";

	const handleSubmit = async (e: React.SyntheticEvent) => {
		e.preventDefault();
		setSaving(true);
		setError(null);
		try {
			const data: ClinicalStatusUpdate = {
				status,
				injuryDescription: showInjuryFields ? injuryDescription || null : null,
				expectedReturn: showInjuryFields && expectedReturn ? expectedReturn : null,
				notes: notes || null,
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
					{athlete.gender === "M" ? t("coach.athleteModal.male") : t("coach.athleteModal.female")}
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
				<InfoItem
					label={t("coach.athleteModal.healthNumber")}
					value={athlete.healthNumber ?? "—"}
				/>
			</div>

			{/* Clinical status form */}
			<form onSubmit={handleSubmit} className="mt-5">
				<h4 className="text-sm font-semibold text-on-surface">
					{t("coach.athleteModal.clinicalStatusTitle")}
				</h4>

				{error && (
					<div className="mt-2 rounded-md border border-red-200 bg-red-50 px-3 py-2 text-xs text-red-700">
						{error}
					</div>
				)}

				<div className="mt-3 space-y-3">
					<label className="block">
						<span className="block text-xs font-medium text-text-light mb-1">
							{t("coach.clinicalStatus.statusLabel")}
						</span>
						<select
							value={status}
							onChange={(e) => setStatus(e.target.value as ClinicalStatusUpdate["status"])}
							className="w-full rounded-md border border-border px-3 py-1.5 text-sm"
						>
							<option value="AVAILABLE">{t("coach.clinicalStatus.available")}</option>
							<option value="INJURED">{t("coach.clinicalStatus.injured")}</option>
							<option value="RECOVERING">{t("coach.clinicalStatus.recovering")}</option>
							<option value="SUSPENDED">{t("coach.clinicalStatus.suspended")}</option>
						</select>
					</label>

					{showInjuryFields && (
						<>
							<label className="block">
								<span className="block text-xs font-medium text-text-light mb-1">
									{t("coach.clinicalStatus.injuryDescription")}
								</span>
								<input
									type="text"
									value={injuryDescription}
									onChange={(e) => setInjuryDescription(e.target.value)}
									className="w-full rounded-md border border-border px-3 py-1.5 text-sm"
									placeholder={t("coach.clinicalStatus.injuryPlaceholder")}
								/>
							</label>
							<label className="block">
								<span className="block text-xs font-medium text-text-light mb-1">
									{t("coach.clinicalStatus.expectedReturn")}
								</span>
								<input
									type="date"
									value={expectedReturn}
									onChange={(e) => setExpectedReturn(e.target.value)}
									className="w-full rounded-md border border-border px-3 py-1.5 text-sm"
								/>
							</label>
						</>
					)}

					<label className="block">
						<span className="block text-xs font-medium text-text-light mb-1">
							{t("coach.clinicalStatus.notes")}
						</span>
						<textarea
							value={notes}
							onChange={(e) => setNotes(e.target.value)}
							rows={2}
							className="w-full rounded-md border border-border px-3 py-1.5 text-sm resize-none"
							placeholder={t("coach.clinicalStatus.notesPlaceholder")}
						/>
					</label>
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

function formatDate(dateStr: string): string {
	const [year, month, day] = dateStr.split("-");
	return `${day}/${month}/${year}`;
}
