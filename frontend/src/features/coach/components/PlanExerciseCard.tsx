import { useDraggable, useDroppable } from "@dnd-kit/core";
import { useState } from "react";
import { ConfirmDialog, ICONS, Icon } from "@/components/ui";
import { Badge } from "@/components/ui/Badge";
import { ZoomableImage } from "@/components/ui/ZoomableImage";
import { useReadOnly } from "@/contexts/ReadOnlyContext";
import { t } from "@/i18n";
import { minutesText } from "@/utils/duration";
import { playersText } from "../library/exerciseForm";
import type { DraftExercise, VolumeRow } from "../plan/utPlan";

interface PlanExerciseCardProps {
	readonly exercise: DraftExercise;
	readonly volume: VolumeRow;
	readonly canMoveUp: boolean;
	readonly canMoveDown: boolean;
	readonly onEdit: () => void;
	readonly onMove: (direction: -1 | 1) => void;
	readonly onRemove: () => void;
	/** Who can take part, given the squad's return-to-play stages. */
	readonly ableText?: string | null;
	/** Ticks that the exercise didn't happen; left out where the team doesn't record it. */
	readonly onToggleNotDone?: () => void;
}

const BUTTON =
	"flex h-11 w-11 cursor-pointer items-center justify-center rounded-lg text-text-light transition hover:bg-surface-dim hover:text-on-surface disabled:cursor-default disabled:opacity-30 disabled:hover:bg-transparent";

/** One exercise of a training plan: what it is, how long it takes and where it sits in the session. */
export function PlanExerciseCard({
	exercise,
	volume,
	canMoveUp,
	canMoveDown,
	onEdit,
	onMove,
	onRemove,
	ableText,
	onToggleNotDone,
}: PlanExerciseCardProps) {
	const { content } = exercise;
	const unclassified = onToggleNotDone && !content.details?.principles.length;
	const name = content.name;
	const readOnly = useReadOnly();
	const [confirming, setConfirming] = useState(false);
	const drag = useDraggable({ id: exercise.key, disabled: readOnly });
	const drop = useDroppable({ id: `exercise:${exercise.key}`, disabled: readOnly });
	const style = drag.transform
		? { transform: `translate(${drag.transform.x}px, ${drag.transform.y}px)` }
		: undefined;
	return (
		<li
			ref={(node) => {
				drag.setNodeRef(node);
				drop.setNodeRef(node);
			}}
			style={style}
			className={`flex gap-3 rounded-xl border bg-surface p-3 ${
				drag.isDragging ? "relative z-10 opacity-80 shadow-lg ring-2 ring-primary/30" : ""
			} ${drop.isOver && !drag.isDragging ? "border-primary" : "border-border"}`}
		>
			{!readOnly && (
				<button
					type="button"
					{...drag.listeners}
					{...drag.attributes}
					aria-label={`${t("coach.plan.drag")}: ${name}`}
					title={t("coach.plan.drag")}
					className="-ml-1 flex shrink-0 cursor-grab touch-none items-center self-stretch text-text-light hover:text-on-surface active:cursor-grabbing"
				>
					<Icon name={ICONS.drag} size={22} />
				</button>
			)}
			{content.diagramUrl && (
				<ZoomableImage
					src={content.diagramUrl}
					alt={name}
					className="h-20 w-20 rounded-lg border border-border bg-white object-contain"
				/>
			)}
			<div className="min-w-0 flex-1">
				<button
					type="button"
					onClick={onEdit}
					aria-label={`${t("coach.plan.edit")}: ${name}`}
					className={`block max-w-full cursor-pointer truncate text-start font-medium text-on-surface hover:text-primary ${
						exercise.notDone ? "line-through" : ""
					}`}
				>
					{name}
				</button>
				<p className="mt-1 flex flex-wrap items-center gap-x-3 gap-y-1 text-xs text-text-light">
					<span>{t("coach.plan.exerciseVolume", { minutes: minutesText(volume.minutes) })}</span>
					<span>{t("coach.plan.cumulative", { minutes: minutesText(volume.cumulative) })}</span>
					{ableText && <span>{ableText}</span>}
					{content.players != null && (
						<span>
							{t("coach.library.playersShort", {
								count: playersText(content.players, content.playersMax) as string,
							})}
						</span>
					)}
					{exercise.sourceExerciseId && exercise.sourceVersion != null && (
						<Badge variant="gray">{t("coach.plan.fromLibrary")}</Badge>
					)}
					{unclassified && <Badge variant="amber">{t("coach.library.unclassified")}</Badge>}
				</p>
				{content.objectives && (
					<p className="mt-1 line-clamp-2 text-xs text-text-light">{content.objectives}</p>
				)}
				{onToggleNotDone && !readOnly && (
					<button
						type="button"
						aria-pressed={exercise.notDone ?? false}
						onClick={onToggleNotDone}
						className="mt-1 inline-flex min-h-8 pointer-coarse:min-h-11 cursor-pointer items-center gap-1.5 text-xs font-medium text-text-light hover:text-on-surface"
					>
						<Icon name={exercise.notDone ? "check_box" : "check_box_outline_blank"} size={18} />
						{t("coach.plan.notDone")}
					</button>
				)}
			</div>
			{!readOnly && (
				<div className="flex shrink-0 flex-col items-center sm:flex-row">
					<button
						type="button"
						className={BUTTON}
						disabled={!canMoveUp}
						onClick={() => onMove(-1)}
						aria-label={`${t("coach.plan.moveUp")}: ${name}`}
					>
						<Icon name="arrow_upward" size={24} />
					</button>
					<button
						type="button"
						className={BUTTON}
						disabled={!canMoveDown}
						onClick={() => onMove(1)}
						aria-label={`${t("coach.plan.moveDown")}: ${name}`}
					>
						<Icon name="arrow_downward" size={24} />
					</button>
					<button
						type="button"
						className={BUTTON}
						onClick={() => setConfirming(true)}
						aria-label={`${t("coach.plan.remove")}: ${name}`}
					>
						<Icon name="close" size={24} />
					</button>
					<ConfirmDialog
						open={confirming}
						title={t("coach.plan.removeTitle")}
						message={t("coach.plan.removeMessage", { name })}
						confirmLabel={t("coach.plan.removeConfirm")}
						onConfirm={() => {
							setConfirming(false);
							onRemove();
						}}
						onCancel={() => setConfirming(false)}
					/>
				</div>
			)}
		</li>
	);
}
