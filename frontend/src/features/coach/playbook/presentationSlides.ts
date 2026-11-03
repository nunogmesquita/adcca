import type { MoveSummary } from "@/api/coachMoves";
import type { Playbook } from "@/api/coachPlaybook";

/** One screen of a presentation. A move is one slide whose steps are walked through in place. */
export type Slide =
	| { kind: "cover"; title: string; team: string; season: string }
	| {
			kind: "chapter";
			chapterIndex: number;
			title: string;
			subtitle: string | null;
			principles: string[];
	  }
	| {
			kind: "move";
			chapterIndex: number;
			chapterTitle: string;
			moveIndex: number;
			moveCount: number;
			move: MoveSummary;
	  };

/** The cover, then each chapter's opener followed by its moves, in the caderno's order. */
export function slidesOf(playbook: Playbook): Slide[] {
	const slides: Slide[] = [
		{ kind: "cover", title: playbook.title, team: playbook.teamName, season: playbook.season },
	];
	playbook.chapters.forEach((chapter, chapterIndex) => {
		slides.push({
			kind: "chapter",
			chapterIndex,
			title: chapter.title,
			subtitle: chapter.subtitle,
			principles: chapter.principles,
		});
		for (const [moveIndex, move] of chapter.moves.entries()) {
			slides.push({
				kind: "move",
				chapterIndex,
				chapterTitle: chapter.title,
				moveIndex,
				moveCount: chapter.moves.length,
				move,
			});
		}
	});
	return slides;
}

/** Where "next" leads from a slide and step: the next step of a move first, then the next slide. */
export function advance(
	slides: Slide[],
	slide: number,
	step: number,
	by: 1 | -1,
): [number, number] {
	const current = slides[slide];
	const steps = current?.kind === "move" ? Math.max(1, current.move.frames.length) : 1;
	if (by === 1 && step < steps - 1) return [slide, step + 1];
	if (by === -1 && step > 0) return [slide, step - 1];
	const target = Math.min(slides.length - 1, Math.max(0, slide + by));
	if (target === slide) return [slide, step];
	const next = slides[target];
	const nextSteps = next?.kind === "move" ? Math.max(1, next.move.frames.length) : 1;
	return [target, by === 1 ? 0 : nextSteps - 1];
}
