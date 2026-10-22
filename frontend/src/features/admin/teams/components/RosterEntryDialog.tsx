import { useState } from "react";
import type { RosterEntryUpdate, TeamAthlete } from "@/api/teams.ts";
import { RosterEntryFields } from "@/components/form/RosterEntryFields";
import { Button, Dialog, DialogFooter } from "@/components/ui";
import { t } from "@/i18n";
import { parseJerseyNumber } from "@/utils/playerPosition";

interface RosterEntryDialogProps {
	sport: string;
	athlete: TeamAthlete;
	teammates: TeamAthlete[];
	onConfirm: (entry: RosterEntryUpdate) => void;
	onCancel: () => void;
}

/**
 * Edits a player's shirt number on a team; a number another player wears is refused. The position
 * is shown but belongs to the coach.
 */
export function RosterEntryDialog({
	sport,
	athlete,
	teammates,
	onConfirm,
	onCancel,
}: Readonly<RosterEntryDialogProps>) {
	const [jersey, setJersey] = useState(athlete.jerseyNumber?.toString() ?? "");

	const number = parseJerseyNumber(jersey);
	const owner =
		number == null
			? undefined
			: teammates.find((m) => m.id !== athlete.id && m.jerseyNumber === number);
	let numberError: string | null = null;
	if (number === undefined) numberError = t("common.rosterEntry.numberInvalid");
	else if (owner)
		numberError = t("common.rosterEntry.numberTaken", { number: jersey, owner: owner.name });

	const submit = () => {
		if (numberError || number === undefined) return;
		onConfirm({ jerseyNumber: number });
	};

	return (
		<Dialog
			open
			onClose={onCancel}
			title={t("admin.teams.jerseyTitle", { name: athlete.name })}
			maxWidth="max-w-sm"
		>
			<form
				onSubmit={(e) => {
					e.preventDefault();
					submit();
				}}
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
				<DialogFooter>
					<Button type="button" variant="outline" onClick={onCancel}>
						{t("common.cancel")}
					</Button>
					<Button type="submit" disabled={numberError !== null}>
						{t("common.save")}
					</Button>
				</DialogFooter>
			</form>
		</Dialog>
	);
}
