import { useEffect, useState } from "react";
import type { DiagramFrame } from "@/api/coachMoves";
import { t } from "@/i18n";
import { animationLength, momentAt } from "../moveAnimation";
import { CourtDiagram } from "./CourtDiagram";

/** A move playing over and over: the players and the ball go from each step to the next. */
export function MovePlayer({ frames }: { readonly frames: readonly DiagramFrame[] }) {
	const [ms, setMs] = useState(0);

	useEffect(() => {
		let request = 0;
		let start: number | null = null;
		const tick = (now: number) => {
			start ??= now;
			setMs((now - start) % animationLength(frames));
			request = requestAnimationFrame(tick);
		};
		request = requestAnimationFrame(tick);
		return () => cancelAnimationFrame(request);
	}, [frames]);

	const { frame, step } = momentAt(frames, ms);
	return (
		<div>
			<CourtDiagram frame={frame} label={t("coach.moves.animation.label")} className="rounded-lg" />
			<p className="mt-2 text-sm text-on-surface-variant">
				<strong className="text-on-surface">
					{t("coach.moves.editor.step", { step: step + 1 })}
				</strong>{" "}
				{frames[step]?.note}
			</p>
		</div>
	);
}
