import { Link } from "react-router";
import type { MoveSummary } from "@/api/coachMoves";
import { t } from "@/i18n";
import { MoveThumb } from "./MoveThumb";

interface MoveTileProps {
	readonly move: MoveSummary;
	readonly momentName: string;
	readonly to: string;
}

/** A move in the library: the drawing is the tile, with its name and where it belongs underneath. */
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
		<li className="flex flex-col">
			<MoveThumb move={move} />
			<div className="flex flex-1 flex-col gap-1 px-0.5 pt-2.5">
				<Link to={to} className="text-base font-bold text-on-surface hover:text-primary">
					{move.title}
				</Link>
				<p className="text-sm text-on-surface-variant">{meta}</p>
				{move.authorName ? (
					<p className="mt-auto pt-1 text-sm text-on-surface-variant">{move.authorName}</p>
				) : null}
			</div>
		</li>
	);
}
