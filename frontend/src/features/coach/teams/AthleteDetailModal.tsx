import { useState } from "react";
import { type SquadAthlete, updateRosterEntry } from "@/api/coachTeams";
import { RosterEntryFields } from "@/components/form/RosterEntryFields";
import { Avatar } from "@/components/ui/Avatar";
import { ButtonLink } from "@/components/ui/ButtonLink";
import { DetailField } from "@/components/ui/DetailField";
import { EditDialog } from "@/components/ui/EditDialog";
import { t } from "@/i18n";
import { formatDate } from "@/utils/dateUtils";
import { initials } from "@/utils/initials";
import {
	jerseyNumberError,
	type PlayerPosition,
	parseJerseyNumber,
	positionLabel,
	positionsOf,
} from "@/utils/playerPosition";
import { shortName } from "@/utils/shortName";
import { hasJerseyNumbers } from "@/utils/sportRules";
import { AvailabilityBadge } from "../components/AvailabilityBadge";
import { EmdBadge } from "../components/EmdBadge";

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
	/** The player as saved; the dialog then closes. */
	onRosterEntrySaved: (updated: SquadAthlete) => void;
}

/**
 * A squad player: their profile and availability, and what the coach edits (shirt number and
 * position), saved with one Guardar. Closing with unsaved changes asks first.
 */
export function AthleteDetailModal({
	sport,
	level,
	showPositions = true,
	athlete,
	teammates = [],
	teamId,
	onClose,
	onRosterEntrySaved,
}: Readonly<AthleteDetailModalProps>) {
	const [jersey, setJersey] = useState(athlete.jerseyNumber?.toString() ?? "");
	const [position, setPosition] = useState<PlayerPosition | null>(athlete.position);
	const [error, setError] = useState<string | null>(null);

	const editsRoster = hasJerseyNumbers(sport) || positionsOf(sport, level).length > 0;
	const number = parseJerseyNumber(jersey);
	const numberError = jerseyNumberError(
		jersey,
		athlete.athleteId,
		teammates.map((m) => ({ id: m.athleteId, name: m.name, jerseyNumber: m.jerseyNumber })),
	);
	const dirty = number !== athlete.jerseyNumber || position !== athlete.position;

	const save = async () => {
		if (number === undefined) return false;
		setError(null);
		try {
			onRosterEntrySaved(
				await updateRosterEntry(teamId, athlete.athleteId, { jerseyNumber: number, position }),
			);
			return true;
		} catch (err) {
			setError(err instanceof Error ? err.message : t("coach.rosterEntry.saveError"));
			return false;
		}
	};

	return (
		<EditDialog
			open
			title={shortName(athlete.name)}
			dirty={dirty}
			onSave={save}
			onClose={onClose}
			error={error}
			saveDisabled={!dirty || numberError !== null}
			maxWidth="max-w-lg"
			footerStart={
				<ButtonLink to={`/treinador/atletas/${athlete.athleteId}`} variant="outline">
					{t("coach.athleteModal.openRecord")}
				</ButtonLink>
			}
		>
			<div className="flex items-center gap-4">
				<Avatar
					initial={initials(athlete.name)}
					photoUrl={athlete.photoUrl}
					alt={athlete.name}
					size="md"
				/>
				<p className="text-sm text-text-light">
					{athlete.jerseyNumber != null && `#${athlete.jerseyNumber} · `}
					{athlete.position && `${positionLabel(athlete.position)} · `}
					{genderLabel(athlete.gender)}
				</p>
			</div>

			<div className="mt-5 grid grid-cols-2 gap-3 rounded-lg bg-surface-dim p-4 text-sm">
				<DetailField
					label={t("coach.athleteModal.birthDate")}
					value={formatDate(athlete.birthDate, "—")}
				/>
				<DetailField
					label={t("coach.athleteModal.height")}
					value={athlete.height ? t("common.units.cm", { value: String(athlete.height) }) : "—"}
				/>
				<DetailField
					label={t("coach.athleteModal.weight")}
					value={athlete.weight ? t("common.units.kg", { value: String(athlete.weight) }) : "—"}
				/>
			</div>

			{editsRoster && (
				<section className="mt-5" aria-label={t("coach.rosterEntry.title")}>
					<h4 className="text-sm font-semibold text-on-surface">{t("coach.rosterEntry.title")}</h4>
					<div className="mt-3">
						<RosterEntryFields
							sport={sport}
							level={level}
							showPositions={showPositions}
							canEditPosition
							jerseyNumber={jersey}
							position={position}
							onJerseyNumberChange={setJersey}
							onPositionChange={setPosition}
							numberError={numberError}
						/>
					</div>
				</section>
			)}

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
				<ButtonLink to={`/treinador/atletas/${athlete.athleteId}/fisico`} variant="link">
					{t("coach.athleteModal.availabilityManage")}
				</ButtonLink>
			</div>
		</EditDialog>
	);
}

function genderLabel(gender: string): string {
	if (gender === "M") return t("coach.athleteModal.male");
	if (gender === "F") return t("coach.athleteModal.female");
	return "—";
}
