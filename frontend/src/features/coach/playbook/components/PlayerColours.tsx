import type { DiagramFrame } from "@/api/coachMoves";
import { t } from "@/i18n";
import { colourOf, PLAYER_COLOURS, type PlayerColour } from "../diagramEdits";
import { PALETTES } from "../diagramGeometry";

const { sides, goalkeeper } = PALETTES.screen;

function Dot({ colour }: { readonly colour: PlayerColour }) {
	return (
		<span
			aria-hidden="true"
			className="block size-6 shrink-0 rounded-full border border-navy"
			style={{ backgroundColor: colour === "KEEPER" ? goalkeeper : sides[colour].fill }}
		/>
	);
}

interface ColourPickerProps {
	readonly frame: DiagramFrame;
	readonly selection: readonly number[];
	readonly onPick: (colour: PlayerColour) => void;
}

/** The colours to give the picked players, one or several; nothing when none is a player. */
export function ColourPicker({ frame, selection, onPick }: ColourPickerProps) {
	const players = selection.flatMap((index) => {
		const item = frame.items[index];
		return item?.kind === "PLAYER" ? [item] : [];
	});
	if (players.length === 0) return null;
	return (
		<fieldset className="text-sm font-semibold">
			<legend className="mb-1">{t("coach.moves.editor.colour")}</legend>
			<div className="flex flex-wrap gap-1">
				{PLAYER_COLOURS.map((colour) => {
					const all = players.every((player) => colourOf(player) === colour);
					return (
						<button
							key={colour}
							type="button"
							aria-label={t(`coach.moves.editor.colours.${colour}`)}
							aria-pressed={all}
							onClick={() => onPick(colour)}
							className={`flex size-11 items-center justify-center rounded-lg border-2 ${
								all ? "border-navy-ink" : "border-transparent hover:border-outline-variant"
							}`}
						>
							<Dot colour={colour} />
						</button>
					);
				})}
			</div>
		</fieldset>
	);
}
