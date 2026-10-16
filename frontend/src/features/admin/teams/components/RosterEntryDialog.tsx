import { useState } from "react";
import type { RosterEntryUpdate, TeamAthlete } from "@/api/teams.ts";
import { RosterEntryFields } from "@/components/form/RosterEntryFields";
import { Button, Dialog, DialogFooter } from "@/components/ui";
import { t } from "@/i18n";
import { type PlayerPosition, parseJerseyNumber } from "@/utils/playerPosition";

interface RosterEntryDialogProps {
	athlete: TeamAthlete;
	teammates: TeamAthlete[];
	onConfirm: (entry: RosterEntryUpdate) => void;
	onCancel: () => void;
}

/** Edits a player's number and position on a team; a number another player wears is refused. */
export function RosterEntryDialog({
	athlete,
	teammates,
	onConfirm,
	onCancel,
}: Readonly<RosterEntryDialogProps>) {
	const [jersey, setJersey] = useState(athlete.jerseyNumber?.toString() ?? "");
	const [position, setPosition] = useState<PlayerPosition | null>(athlete.position);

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
		onConfirm({ jerseyNumber: number, position });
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
					jerseyNumber={jersey}
					position={position}
					onJerseyNumberChange={setJersey}
					onPositionChange={setPosition}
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
