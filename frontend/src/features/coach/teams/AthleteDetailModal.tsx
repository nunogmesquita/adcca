import { useState } from "react";
import { type AttendanceStats, saveBodyMeasures, saveInjured } from "@/api/coachPhysical";
import { type SquadAthlete, updateRosterEntry } from "@/api/coachTeams";
import { Field } from "@/components/form/Field";
import { RosterEntryFields } from "@/components/form/RosterEntryFields";
import { Avatar } from "@/components/ui/Avatar";
import { ButtonLink } from "@/components/ui/ButtonLink";
import { DetailField } from "@/components/ui/DetailField";
import { EditDialog } from "@/components/ui/EditDialog";
import { t } from "@/i18n";
import { formatDate } from "@/utils/dateUtils";
import { errorMessage } from "@/utils/errorMessage";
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
import { InjuredFields } from "../components/InjuredFields";
import { PaperworkBadges } from "../components/PaperworkBadges";
import { injuredChanged, injuredDraft, injuredInput } from "../physical/injured";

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
	/** Trainings attended in this team; left out while not known. */
	attendance?: AttendanceStats;
	onClose: () => void;
	/** The player as saved (number, position, height, weight, injured); the dialog then closes. */
	onRosterEntrySaved: (updated: SquadAthlete) => void;
}

/**
 * A squad player: their profile and attendance, and what the coach edits (shirt number, position,
 * height and weight, whether they are injured), saved with one Guardar. Closing with unsaved changes asks first.
 */
export function AthleteDetailModal({
	sport,
	level,
	showPositions = true,
	athlete,
	teammates = [],
	teamId,
	attendance,
	onClose,
	onRosterEntrySaved,
}: Readonly<AthleteDetailModalProps>) {
	const [jersey, setJersey] = useState(athlete.jerseyNumber?.toString() ?? "");
	const [position, setPosition] = useState<PlayerPosition | null>(athlete.position);
	const [height, setHeight] = useState(athlete.height?.toString() ?? "");
	const [weight, setWeight] = useState(athlete.weight?.toString() ?? "");
	const [injured, setInjured] = useState(injuredDraft(athlete.injury));
	const [error, setError] = useState<string | null>(null);

	const editsRoster = hasJerseyNumbers(sport) || positionsOf(sport, level).length > 0;
	const number = parseJerseyNumber(jersey);
	const numberError = jerseyNumberError(
		jersey,
		athlete.athleteId,
		teammates.map((m) => ({ id: m.athleteId, name: m.name, jerseyNumber: m.jerseyNumber })),
	);
	const rosterDirty =
		editsRoster && (number !== athlete.jerseyNumber || position !== athlete.position);
	// An emptied box keeps what is on record: only a new value replaces it.
	const newHeight = changed(height, athlete.height);
	const newWeight = changed(weight, athlete.weight);
	const bodyDirty = newHeight !== undefined || newWeight !== undefined;
	const injuredDirty = injuredChanged(injured, athlete.injury);
	const dirty = rosterDirty || bodyDirty || injuredDirty;

	const save = async () => {
		if (rosterDirty && number === undefined) return false;
		setError(null);
		try {
			let updated = athlete;
			if (rosterDirty && number !== undefined) {
				updated = await updateRosterEntry(teamId, athlete.athleteId, {
					jerseyNumber: number,
					position,
				});
				// Shown at once: should the measures fail next, the squad still has the new number.
				onRosterEntrySaved(updated);
			}
			if (bodyDirty) {
				const body = await saveBodyMeasures(athlete.athleteId, {
					height: newHeight,
					weight: newWeight,
				});
				updated = { ...updated, height: body.height, weight: body.weight };
				onRosterEntrySaved(updated);
			}
			if (injuredDirty) {
				const { injury } = await saveInjured(athlete.athleteId, injuredInput(injured));
				onRosterEntrySaved({ ...updated, injury });
			}
			return true;
		} catch (err) {
			setError(errorMessage(err, t("coach.athleteModal.saveError")));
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
					expandable
				/>
				<p className="text-sm text-text-light">
					{athlete.jerseyNumber != null && `#${athlete.jerseyNumber} · `}
					{athlete.position && `${positionLabel(athlete.position)} · `}
					{genderLabel(athlete.gender)}
				</p>
			</div>

			<div className="mt-5 rounded-lg bg-surface-dim p-4 text-sm">
				<DetailField
					label={t("coach.athleteModal.birthDate")}
					value={formatDate(athlete.birthDate, "—")}
				/>
			</div>

			<section className="mt-5" aria-label={t("coach.athleteModal.measuresTitle")}>
				<h4 className="text-sm font-semibold text-on-surface">
					{t("coach.athleteModal.measuresTitle")}
				</h4>
				<div className="mt-3 grid grid-cols-2 gap-3">
					<Field
						label={t("coach.athleteModal.heightCm")}
						value={height}
						onChange={setHeight}
						digitsOnly
						maxLength={3}
					/>
					<Field
						label={t("coach.athleteModal.weightKg")}
						value={weight}
						onChange={setWeight}
						digitsOnly
						maxLength={3}
					/>
				</div>
			</section>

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
				<div className="flex flex-wrap items-center gap-2 empty:hidden">
					<PaperworkBadges emd={athlete.emd} modelo2={athlete.modelo2} />
				</div>
				<InjuredFields
					value={injured}
					onChange={setInjured}
					injury={athlete.injury}
					attendance={attendance}
				/>
			</div>
		</EditDialog>
	);
}

/** The typed whole number when it is new and above zero; undefined keeps the record's value. */
function changed(typed: string, current: number | null): number | undefined {
	const value = Number.parseInt(typed, 10);
	return value > 0 && value !== current ? value : undefined;
}

function genderLabel(gender: string): string {
	if (gender === "M") return t("coach.athleteModal.male");
	if (gender === "F") return t("coach.athleteModal.female");
	return "—";
}
