import { useState } from "react";
import type { RosterEntryUpdate, TeamAthlete } from "@/api/teams";
import { RosterEntryFields } from "@/components/form/RosterEntryFields";
import { FormDialog } from "@/components/ui";
import { t } from "@/i18n";
import { jerseyNumberError, parseJerseyNumber } from "@/utils/playerPosition";

interface RosterEntryDialogProps {
	sport: string;
	athlete: TeamAthlete;
	teammates: TeamAthlete[];
	onSave: (entry: RosterEntryUpdate) => Promise<void>;
	onClose: () => void;
}

/**
 * Edits a player's shirt number on a team; a number another player wears is refused. The position
 * is shown but belongs to the coach.
 */
export function RosterEntryDialog({
	sport,
	athlete,
	teammates,
	onSave,
	onClose,
}: Readonly<RosterEntryDialogProps>) {
	const [jersey, setJersey] = useState(athlete.jerseyNumber?.toString() ?? "");

	const number = parseJerseyNumber(jersey);
	const numberError = jerseyNumberError(jersey, athlete.id, teammates);

	return (
		<FormDialog
			title={t("admin.teams.jerseyTitle", { name: athlete.name })}
			maxWidth="max-w-sm"
			submitDisabled={numberError !== null || number === undefined}
			onSubmit={() => number !== undefined && onSave({ jerseyNumber: number })}
			onClose={onClose}
		>
			<RosterEntryFields
				sport={sport}
				canEditPosition={false}
				jerseyNumber={jersey}
				position={athlete.position}
				onJerseyNumberChange={setJersey}
				onPositionChange={() => undefined}
				numberError={numberError}
				autoFocus
			/>
		</FormDialog>
	);
}
