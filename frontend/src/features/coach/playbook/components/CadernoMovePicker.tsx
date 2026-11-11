import { useState } from "react";
import type { MoveSummary } from "@/api/coachMoves";
import type { PlaybookChapter } from "@/api/coachPlaybook";
import { Button, Dialog, DialogFooter, EmptyState } from "@/components/ui";
import { t } from "@/i18n";
import { MoveThumb } from "./MoveThumb";

interface CadernoMovePickerProps {
	readonly chapters: readonly PlaybookChapter[];
	/** Moves already in the plan, left out. */
	readonly exclude: readonly string[];
	readonly onAdd: (picked: { move: MoveSummary; chapter: string }[]) => void;
	readonly onClose: () => void;
}

/** Picks moves from the team's caderno, chapter by chapter, for a game's plan. */
export function CadernoMovePicker({ chapters, exclude, onAdd, onClose }: CadernoMovePickerProps) {
	const [picked, setPicked] = useState<{ move: MoveSummary; chapter: string }[]>([]);
	const shown = chapters
		.map((chapter) => ({ chapter, moves: chapter.moves.filter((m) => !exclude.includes(m.id)) }))
		.filter((c) => c.moves.length > 0);
	const toggle = (move: MoveSummary, chapter: string) =>
		setPicked((list) =>
			list.some((p) => p.move.id === move.id)
				? list.filter((p) => p.move.id !== move.id)
				: [...list, { move, chapter }],
		);

	return (
		<Dialog open onClose={onClose} title={t("coach.gamePlan.pickTitle")} maxWidth="max-w-3xl">
			{shown.length === 0 ? (
				<EmptyState variant="section" message={t("coach.gamePlan.noPlaybook")} />
			) : (
				<div className="flex max-h-[60vh] flex-col gap-5 overflow-y-auto">
					{shown.map(({ chapter, moves }) => (
						<fieldset key={chapter.id} className="flex flex-col gap-2">
							<legend className="mb-1 text-sm font-semibold text-navy dark:text-on-surface">
								{chapter.title}
							</legend>
							<ul className="grid grid-cols-1 gap-3 sm:grid-cols-2">
								{moves.map((move) => {
									const on = picked.some((p) => p.move.id === move.id);
									return (
										<li key={move.id}>
											<label
												className={`flex cursor-pointer items-center gap-3 rounded-lg p-2 ${
													on ? "outline outline-2 outline-primary" : "border border-outline-variant"
												}`}
											>
												<input
													type="checkbox"
													checked={on}
													onChange={() => toggle(move, chapter.title)}
													className="size-5 shrink-0 accent-primary"
												/>
												<span className="w-24 shrink-0">
													<MoveThumb move={move} />
												</span>
												<span className="text-sm font-semibold">{move.title}</span>
											</label>
										</li>
									);
								})}
							</ul>
						</fieldset>
					))}
				</div>
			)}
			<DialogFooter>
				<Button variant="outline" onClick={onClose}>
					{t("common.cancel")}
				</Button>
				<Button disabled={picked.length === 0} onClick={() => onAdd(picked)}>
					{t("coach.gamePlan.pickAdd")}
				</Button>
			</DialogFooter>
		</Dialog>
	);
}
