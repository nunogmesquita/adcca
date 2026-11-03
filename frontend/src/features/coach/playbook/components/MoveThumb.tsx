import type { MoveSummary } from "@/api/coachMoves";
import { t } from "@/i18n";
import { CourtDiagram } from "./CourtDiagram";

/** A move's first step, or its imported picture, at whatever width its box gives it. */
export function MoveThumb({
	move,
	className = "",
}: {
	readonly move: Pick<MoveSummary, "frames" | "imageUrl" | "title">;
	readonly className?: string;
}) {
	const first = move.frames[0];
	if (first) return <CourtDiagram frame={first} className={`rounded-md ${className}`} />;
	if (move.imageUrl) {
		return (
			<img
				src={move.imageUrl}
				alt=""
				className={`aspect-[42/22] w-full rounded-md bg-surface-container object-contain ${className}`}
			/>
		);
	}
	return (
		<div
			className={`flex aspect-[42/22] w-full items-center justify-center rounded-md bg-surface-container text-sm text-on-surface-variant ${className}`}
		>
			{t("coach.moves.image")}
		</div>
	);
}
