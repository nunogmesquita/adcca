import { useId } from "react";
import { t } from "@/i18n";
import {
	MAX_JERSEY_NUMBER,
	PLAYER_POSITIONS,
	type PlayerPosition,
	positionLabel,
} from "@/utils/playerPosition";
import { SelectField } from "./SelectField";

interface RosterEntryFieldsProps {
	/** The number as typed; parsed by the owner, so an empty string means "no number". */
	readonly jerseyNumber: string;
	readonly position: PlayerPosition | null;
	readonly onJerseyNumberChange: (value: string) => void;
	readonly onPositionChange: (value: PlayerPosition | null) => void;
	/** Shown under the number, e.g. that another player already wears it. */
	readonly numberError?: string | null;
	readonly autoFocus?: boolean;
}

/** A player's shirt number and position on a team: the two things both coach and admin edit. */
export function RosterEntryFields({
	jerseyNumber,
	position,
	onJerseyNumberChange,
	onPositionChange,
	numberError,
	autoFocus = false,
}: RosterEntryFieldsProps) {
	const numberId = useId();
	return (
		<div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
			<div>
				<label htmlFor={numberId} className="text-label mb-1 block text-on-surface-variant">
					{t("common.rosterEntry.number")}
				</label>
				<input
					id={numberId}
					type="number"
					inputMode="numeric"
					min={0}
					max={MAX_JERSEY_NUMBER}
					value={jerseyNumber}
					// biome-ignore lint/a11y/noAutofocus: the dialog exists to edit this field
					autoFocus={autoFocus}
					onChange={(e) => onJerseyNumberChange(e.target.value)}
					aria-invalid={numberError ? true : undefined}
					className="form-input text-center font-display text-xl text-primary"
					placeholder={t("common.rosterEntry.numberPlaceholder")}
				/>
				{numberError && (
					<p role="alert" className="mt-1 text-xs text-status-danger-text">
						{numberError}
					</p>
				)}
			</div>
			<SelectField
				label={t("common.rosterEntry.position")}
				value={position ?? ""}
				onChange={(value) => onPositionChange(value === "" ? null : (value as PlayerPosition))}
				nullable
				nullLabel={t("common.rosterEntry.noPosition")}
				options={PLAYER_POSITIONS.map((p) => ({ value: p, label: positionLabel(p) }))}
			/>
		</div>
	);
}
