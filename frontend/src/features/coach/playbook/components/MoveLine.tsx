import type { ReactNode } from "react";
import type { MoveSummary } from "@/api/coachMoves";
import { MoveThumb } from "./MoveThumb";

interface MoveLineProps {
	readonly entry: { readonly move: MoveSummary; readonly chapter?: string | null };
	/** Under the title. */
	readonly children?: ReactNode;
}

/** A move of the game plan in one line: its drawing, the chapter it comes from and its title. */
export function MoveLine({ entry: { move, chapter }, children }: MoveLineProps) {
	return (
		<>
			<span className="w-28 shrink-0">
				<MoveThumb move={move} />
			</span>
			<span className="min-w-0 flex-1">
				{chapter ? <span className="block text-sm text-on-surface-variant">{chapter}</span> : null}
				<span className="block text-base font-bold">{move.title}</span>
				{children}
			</span>
		</>
	);
}
