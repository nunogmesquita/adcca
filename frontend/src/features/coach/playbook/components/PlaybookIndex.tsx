import type { PlaybookChapter } from "@/api/coachPlaybook";
import { t } from "@/i18n";

interface PlaybookIndexProps {
	readonly chapters: PlaybookChapter[];
	readonly current: string | null;
	readonly onPick: (id: string) => void;
	readonly children?: React.ReactNode;
}

/** The caderno's índice: chapters in order, with how many moves each one holds. */
export function PlaybookIndex({ chapters, current, onPick, children }: PlaybookIndexProps) {
	return (
		<nav
			aria-label={t("coach.playbook.index")}
			className="rounded-xl border border-outline-variant bg-surface p-2"
		>
			<ol className="flex flex-col gap-0.5">
				{chapters.map((chapter, index) => {
					const on = chapter.id === current;
					return (
						<li key={chapter.id}>
							<button
								type="button"
								aria-current={on ? "true" : undefined}
								onClick={() => onPick(chapter.id)}
								className={`flex w-full items-center gap-2.5 rounded-lg px-2.5 py-2.5 text-left ${
									on ? "bg-plan-training-bg" : "hover:bg-surface-container"
								}`}
							>
								<span
									className={`min-w-5 font-display text-xl font-extrabold leading-none ${
										on ? "text-primary" : "text-on-surface-variant"
									}`}
								>
									{index + 1}
								</span>
								<span
									className={`flex-1 text-[0.95rem] leading-snug ${on ? "font-bold" : "font-medium"}`}
								>
									{chapter.title}
								</span>
								<span className="text-sm text-on-surface-variant">
									{chapter.moves.length > 0 ? chapter.moves.length : "–"}
								</span>
							</button>
						</li>
					);
				})}
			</ol>
			{children}
		</nav>
	);
}
