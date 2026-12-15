import { useId } from "react";
import { t } from "@/i18n";
import {
	MAX_JERSEY_NUMBER,
	type PlayerPosition,
	positionLabel,
	positionsOf,
} from "@/utils/playerPosition";
import { hasJerseyNumbers } from "@/utils/sportRules";
import { SelectField } from "./SelectField";

interface RosterEntryFieldsProps {
	/** Decides which fields the team's sport uses: shirt numbers and positions are not for every sport. */
	readonly sport: string;
	/** The team's level: volleyball's Minis have no positions. */
	readonly level?: string;
	/** False hides the position, for teams too young to have one. */
	readonly showPositions?: boolean;
	/** False shows the position as plain text: only the coach sets it. */
	readonly canEditPosition: boolean;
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
	sport,
	level,
	showPositions = true,
	canEditPosition,
	jerseyNumber,
	position,
	onJerseyNumberChange,
	onPositionChange,
	numberError,
	autoFocus = false,
}: RosterEntryFieldsProps) {
	const numberId = useId();
	const showNumber = hasJerseyNumbers(sport);
	const positions = positionsOf(sport, level);
	const showPosition = positions.length > 0 && showPositions;
	return (
		<div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
			{showNumber && (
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
						// Same box as the position select beside it: its height and its gap under the label.
						className="form-input mt-1 h-[2.625rem] min-h-0 py-0 text-center font-display text-xl text-primary"
						placeholder={t("common.rosterEntry.numberPlaceholder")}
					/>
					{numberError && (
						<p role="alert" className="mt-1 text-xs text-status-danger-text">
							{numberError}
						</p>
					)}
				</div>
			)}
			{showPosition && canEditPosition && (
				<SelectField
					label={t("common.rosterEntry.position")}
					value={position ?? ""}
					onChange={(value) => onPositionChange(value === "" ? null : (value as PlayerPosition))}
					nullable
					nullLabel={t("common.rosterEntry.noPosition")}
					options={positions.map((p) => ({ value: p, label: positionLabel(p) }))}
				/>
			)}
			{showPosition && !canEditPosition && (
				<div>
					<span className="text-label mb-1 block text-on-surface-variant">
						{t("common.rosterEntry.position")}
					</span>
					<p className="py-2 text-sm text-on-surface">
						{position ? positionLabel(position) : t("common.rosterEntry.noPosition")}
					</p>
					<p className="text-xs text-text-light">{t("common.rosterEntry.positionByCoach")}</p>
				</div>
			)}
		</div>
	);
}
