import type { TeamEvent } from "@/api/coachCalendar";
import { lisbonParts } from "../calendar/calendarDates";
import { EVENT_CLASSES, eventLabel, gameDetails, gameTitle } from "../calendar/eventStyle";

interface EventChipProps {
	readonly event: TeamEvent;
	readonly onSelect: (event: TeamEvent) => void;
	/** Also show the end time and place, for lists with room to spare. */
	readonly detailed?: boolean;
}

/**
 * One event as a tappable chip: time, name, and the place when there is room. A detailed game
 * names both teams, its competition and round, the score once played, and where it is.
 */
export function EventChip({ event, onSelect, detailed = false }: EventChipProps) {
	const start = lisbonParts(event.startsAt).time;
	const end = lisbonParts(event.endsAt).time;
	const game = detailed && event.type === "GAME" ? event.game : null;
	const place = game ? (game.venue ?? event.location) : event.location;
	return (
		<button
			type="button"
			onClick={() => onSelect(event)}
			className={`flex min-h-9 w-full pointer-coarse:min-h-11 cursor-pointer items-center gap-2 rounded px-2 py-1 text-start text-xs font-medium transition hover:brightness-95 focus-visible:outline-2 focus-visible:outline-offset-1 focus-visible:outline-primary ${EVENT_CLASSES[event.type]}`}
		>
			<span className="shrink-0 tabular-nums">
				{detailed && event.type !== "GAME" ? `${start}–${end}` : start}
			</span>
			<span className="min-w-0 flex-1 truncate">
				{game ? (
					<>
						<b className="font-semibold">{gameTitle(game)}</b>
						{gameDetails(game).map((part) => (
							<span key={part}> · {part}</span>
						))}
					</>
				) : (
					eventLabel(event)
				)}
			</span>
			{detailed && place && (
				<span className="hidden min-w-0 max-w-[45%] truncate opacity-80 sm:inline">{place}</span>
			)}
		</button>
	);
}
