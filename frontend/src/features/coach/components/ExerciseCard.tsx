import type { ExerciseSummary } from "@/api/coachLibrary";
import { Icon } from "@/components/ui";
import { Badge } from "@/components/ui/Badge";
import { t } from "@/i18n";
import { FUTSAL } from "@/utils/sportRules";
import { playersText } from "../library/exerciseForm";

interface ExerciseCardProps {
	readonly exercise: ExerciseSummary;
	/** What the card does when chosen: open it in the library, or add it to a plan. */
	readonly actionLabel: string;
	readonly onAction: (exercise: ExerciseSummary) => void;
}

/** One exercise of the library: its diagram, what it works on and who last changed it. */
export function ExerciseCard({ exercise, actionLabel, onAction }: ExerciseCardProps) {
	return (
		<li>
			<button
				type="button"
				onClick={() => onAction(exercise)}
				aria-label={`${actionLabel}: ${exercise.name}`}
				className="flex h-full w-full cursor-pointer gap-3 rounded-xl border border-border bg-surface p-3 text-start transition hover:border-primary/40 hover:bg-surface-dim"
			>
				{exercise.diagramUrl ? (
					<img
						src={exercise.diagramUrl}
						alt=""
						loading="lazy"
						className="h-20 w-20 shrink-0 rounded-lg border border-border bg-white object-contain"
					/>
				) : (
					<span
						aria-hidden="true"
						className="flex h-20 w-20 shrink-0 items-center justify-center rounded-lg bg-surface-dim text-text-light"
					>
						<Icon name="sports_soccer" size={24} />
					</span>
				)}
				<span className="min-w-0 flex-1">
					<span className="block truncate font-medium text-on-surface">{exercise.name}</span>
					<span className="mt-1 flex flex-wrap items-center gap-1.5 text-xs text-text-light">
						<Badge variant="gray">{t(`coach.library.part.${exercise.part}`)}</Badge>
						{/* Only the futsal referencial classifies exercises. */}
						{!exercise.classified && (exercise.sport ?? FUTSAL) === FUTSAL && (
							<Badge variant="amber">{t("coach.library.unclassified")}</Badge>
						)}
						{exercise.players != null && (
							<span>
								{t("coach.library.playersShort", {
									count: playersText(exercise.players, exercise.playersMax) as string,
								})}
							</span>
						)}
						{exercise.durationMinutes != null && (
							<span>
								{t("coach.library.minutesShort", { count: String(exercise.durationMinutes) })}
							</span>
						)}
					</span>
					{exercise.objectives && (
						<span className="mt-1 line-clamp-2 block text-xs text-text-light">
							{exercise.objectives}
						</span>
					)}
				</span>
			</button>
		</li>
	);
}
