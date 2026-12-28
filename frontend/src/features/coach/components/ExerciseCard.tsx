import type { ExerciseSummary } from "@/api/coachLibrary";
import { Icon } from "@/components/ui";
import { ActionMenu, type MenuAction } from "@/components/ui/ActionMenu";
import { Badge } from "@/components/ui/Badge";
import { ZoomableImage } from "@/components/ui/ZoomableImage";
import { t } from "@/i18n";
import { playersText } from "../library/exerciseForm";
import { FavouriteStar } from "./FavouriteStar";

interface ExerciseCardProps {
	readonly exercise: ExerciseSummary;
	/** What the card does when chosen: open it in the library, or add it to a plan. */
	readonly actionLabel: string;
	readonly onAction: (exercise: ExerciseSummary) => void;
	/** Stars it, or takes the star off. */
	readonly onFavourite?: (exercise: ExerciseSummary, favourite: boolean) => void;
	/** What else can be done with it, in a menu at the card's corner. */
	readonly menu?: MenuAction[];
	/** Ticks it among several, to delete or export at once. */
	readonly selection?: { readonly selected: boolean; readonly onToggle: () => void };
}

/** One exercise of the library: its diagram, which opens large on a click, and what it works on. */
export function ExerciseCard({
	exercise,
	actionLabel,
	onAction,
	onFavourite,
	menu,
	selection,
}: ExerciseCardProps) {
	return (
		<li className="relative flex h-full gap-3 rounded-xl border border-border bg-surface p-3 transition hover:border-primary/40 hover:bg-surface-dim">
			{selection && (
				<input
					type="checkbox"
					checked={selection.selected}
					onChange={selection.onToggle}
					aria-label={t("coach.library.select", { name: exercise.name })}
					className="checkbox-primary relative z-10 h-5 w-5 shrink-0 cursor-pointer"
				/>
			)}
			{exercise.diagramUrl ? (
				// Above the button's stretched area, so the picture opens large and the rest does the action.
				<span className="relative z-10 shrink-0 self-start">
					<ZoomableImage
						src={exercise.diagramUrl}
						alt={exercise.name}
						className="h-20 w-20 rounded-lg border border-border bg-white object-contain"
					/>
				</span>
			) : (
				<span
					aria-hidden="true"
					className="flex h-20 w-20 shrink-0 items-center justify-center rounded-lg bg-surface-dim text-text-light"
				>
					<Icon name="sports_soccer" size={24} />
				</span>
			)}
			<button
				type="button"
				onClick={() => onAction(exercise)}
				aria-label={`${actionLabel}: ${exercise.name}`}
				className="flex min-w-0 flex-1 cursor-pointer items-start text-start after:absolute after:inset-0 after:rounded-xl"
			>
				<span className="min-w-0 flex-1">
					<span className="block truncate font-medium text-on-surface">{exercise.name}</span>
					<span className="mt-1 flex flex-wrap items-center gap-1.5 text-xs text-text-light">
						{exercise.goalkeeper && <Badge>{t("coach.library.forWho.goalkeeper")}</Badge>}
						{exercise.players != null && (
							<span>
								{t("coach.library.playersShort", {
									count: playersText(exercise.players, exercise.playersMax) as string,
								})}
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
			{(onFavourite || menu) && (
				// Above the button's stretched area, but under another card's open menu.
				<div className="relative z-10 flex shrink-0 items-center self-start has-[[aria-expanded=true]]:z-20">
					{onFavourite && (
						<FavouriteStar
							name={exercise.name}
							favourite={exercise.favourite ?? false}
							onChange={(favourite) => onFavourite(exercise, favourite)}
						/>
					)}
					{menu && (
						<ActionMenu
							label={t("coach.library.actions", { name: exercise.name })}
							actions={menu}
						/>
					)}
				</div>
			)}
		</li>
	);
}
