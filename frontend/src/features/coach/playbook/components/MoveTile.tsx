import { Link } from "react-router";
import type { MoveSummary } from "@/api/coachMoves";
import { t } from "@/i18n";
import { MoveThumb } from "./MoveThumb";

interface MoveTileProps {
	readonly move: MoveSummary;
	readonly momentName: string;
	readonly to: string;
}

/** A move in the library: its drawing, name and where it belongs, all of it opening the move. */
export function MoveTile({ move, momentName, to }: MoveTileProps) {
	const steps = move.frames.length;
	const meta = [
		momentName,
		move.tactic,
		steps === 0
			? t("coach.moves.image")
			: steps === 1
				? t("coach.moves.oneStep")
				: t("coach.moves.steps", { count: steps }),
	]
		.filter(Boolean)
		.join(". ");
	return (
		<li>
			<Link to={to} aria-label={move.title} className="group flex h-full flex-col">
				<MoveThumb move={move} />
				<span className="flex flex-1 flex-col gap-1 px-0.5 pt-2.5">
					<span className="text-base font-bold text-on-surface group-hover:text-primary">
						{move.title}
					</span>
					<span className="text-sm text-on-surface-variant">{meta}</span>
					{move.authorName ? (
						<span className="mt-auto pt-1 text-sm text-on-surface-variant">{move.authorName}</span>
					) : null}
				</span>
			</Link>
		</li>
	);
}
