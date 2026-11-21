import { useState } from "react";
import { type SquadAthlete, updateRosterEntry } from "@/api/coachTeams";
import { RosterEntryFields } from "@/components/form/RosterEntryFields";
import { Alert } from "@/components/ui/Alert";
import { Button } from "@/components/ui/Button";
import { t } from "@/i18n";
import {
	jerseyNumberError,
	type PlayerPosition,
	parseJerseyNumber,
	positionsOf,
} from "@/utils/playerPosition";
import { hasJerseyNumbers } from "@/utils/sportRules";

interface RosterEntryFormProps {
	readonly sport: string;
	/** The team's level: volleyball's Minis have no positions. */
	readonly level?: string;
	/** False below the age where positions matter. */
	readonly showPositions?: boolean;
	readonly athlete: SquadAthlete;
	/** The rest of the squad, so a number another player wears is refused before saving. */
	readonly teammates?: readonly SquadAthlete[];
	readonly teamId: string;
	readonly onSaved: (updated: SquadAthlete) => void;
}

/** The player's shirt number and position, saved on their own. */
export function RosterEntryForm({
	sport,
	level,
	showPositions = true,
	athlete,
	teammates = [],
	teamId,
	onSaved,
}: RosterEntryFormProps) {
	const [jersey, setJersey] = useState(athlete.jerseyNumber?.toString() ?? "");
	const [position, setPosition] = useState<PlayerPosition | null>(athlete.position);
	const [saving, setSaving] = useState(false);
	const [error, setError] = useState<string | null>(null);

	const number = parseJerseyNumber(jersey);
	const numberError = jerseyNumberError(
		jersey,
		athlete.athleteId,
		teammates.map((m) => ({ id: m.athleteId, name: m.name, jerseyNumber: m.jerseyNumber })),
	);
	const invalid = numberError !== null;
	const unchanged = number === athlete.jerseyNumber && position === athlete.position;

	const submit = async (e: React.SyntheticEvent) => {
		e.preventDefault();
		if (number === undefined) return;
		setSaving(true);
		setError(null);
		try {
			onSaved(
				await updateRosterEntry(teamId, athlete.athleteId, { jerseyNumber: number, position }),
			);
		} catch (err) {
			setError(err instanceof Error ? err.message : t("coach.rosterEntry.saveError"));
		} finally {
			setSaving(false);
		}
	};

	if (!hasJerseyNumbers(sport) && positionsOf(sport, level).length === 0) return null;

	return (
		<form onSubmit={submit} aria-label={t("coach.rosterEntry.title")}>
			<h4 className="text-sm font-semibold text-on-surface">{t("coach.rosterEntry.title")}</h4>
			{error && <Alert className="mt-2">{error}</Alert>}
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
			<div className="mt-3 flex justify-end">
				<Button
					type="submit"
					variant="outline"
					loading={saving}
					loadingText={t("common.saving")}
					disabled={saving || invalid || unchanged}
				>
					{t("coach.rosterEntry.save")}
				</Button>
			</div>
		</form>
	);
}
