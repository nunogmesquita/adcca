import { Link } from "react-router";
import type { SquadAthlete } from "@/api/coachTeams";
import { Avatar } from "@/components/ui/Avatar";
import { Button } from "@/components/ui/Button";
import { Dialog, DialogFooter } from "@/components/ui/Dialog";
import { t } from "@/i18n";
import { formatDate } from "@/utils/dateUtils";
import { initials } from "@/utils/initials";
import { positionLabel } from "@/utils/playerPosition";
import { shortName } from "@/utils/shortName";
import { AvailabilityBadge } from "../components/AvailabilityBadge";
import { EmdBadge } from "../components/EmdBadge";
import { RosterEntryForm } from "../components/RosterEntryForm";

interface AthleteDetailModalProps {
	sport: string;
	/** The team's level: volleyball's Minis have no positions. */
	level?: string;
	/** False below the age where positions matter. */
	showPositions?: boolean;
	athlete: SquadAthlete;
	/** The rest of the squad, for the shirt-number check. */
	teammates?: readonly SquadAthlete[];
	teamId: string;
	onClose: () => void;
	/** The number or position changed; the dialog stays open on the updated player. */
	onRosterEntrySaved: (updated: SquadAthlete) => void;
}

export function AthleteDetailModal({
	sport,
	level,
	showPositions = true,
	athlete,
	teammates,
	teamId,
	onClose,
	onRosterEntrySaved,
}: Readonly<AthleteDetailModalProps>) {
	return (
		<Dialog open={true} onClose={onClose} title={shortName(athlete.name)} maxWidth="max-w-lg">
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
					level={level}
					showPositions={showPositions}
					key={`${athlete.jerseyNumber}-${athlete.position}`}
					athlete={athlete}
					teammates={teammates}
					teamId={teamId}
					onSaved={onRosterEntrySaved}
				/>
			</div>

			<div className="mt-5 space-y-2">
				<h4 className="text-sm font-semibold text-on-surface">
					{t("coach.athleteModal.availabilityTitle")}
				</h4>
				<div className="flex flex-wrap items-center gap-2">
					<AvailabilityBadge injury={athlete.injury} />
					<EmdBadge status={athlete.emd} />
				</div>
				{athlete.injury?.description && (
					<p className="text-sm text-text-light">{athlete.injury.description}</p>
				)}
				<Link
					to={`/treinador/atletas/${athlete.athleteId}/fisico`}
					className="inline-flex min-h-11 items-center text-sm font-medium text-primary hover:underline"
				>
					{t("coach.athleteModal.availabilityManage")}
				</Link>
			</div>

			<DialogFooter>
				<Button type="button" variant="outline" onClick={onClose}>
					{t("coach.athleteModal.close")}
				</Button>
			</DialogFooter>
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
