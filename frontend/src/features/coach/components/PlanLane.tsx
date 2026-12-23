import { useDroppable } from "@dnd-kit/core";
import type { ReactNode } from "react";
import type { UtPart } from "@/api/coachLibrary";
import { Button } from "@/components/ui/Button";
import { CreateButton } from "@/components/ui/CreateButton";
import { useReadOnly } from "@/contexts/ReadOnlyContext";
import { t } from "@/i18n";
import { minutesText } from "@/utils/duration";
import type { Lane } from "../plan/utPlan";

interface PlanLaneProps {
	readonly part: UtPart;
	readonly lane: Lane;
	/** Shown above the exercises; left out where the training has a single lane. */
	readonly title?: string;
	readonly minutes: number;
	readonly empty: boolean;
	readonly onAddFromLibrary: () => void;
	readonly onAddNew: () => void;
	/** The lane's exercise cards. */
	readonly children: ReactNode;
}

/**
 * One lane of a part of the training (the field players' or the goalkeepers'): its time, the ways to
 * add an exercise, and the exercises. An exercise of this lane dragged here lands at its end.
 */
export function PlanLane({
	part,
	lane,
	title,
	minutes,
	empty,
	onAddFromLibrary,
	onAddNew,
	children,
}: PlanLaneProps) {
	const readOnly = useReadOnly();
	const { isOver, setNodeRef } = useDroppable({ id: `part:${part}:${lane}`, disabled: readOnly });
	return (
		<section
			ref={setNodeRef}
			aria-label={title}
			className={`min-w-0 space-y-2 rounded-xl transition-colors ${isOver ? "bg-primary/5" : ""}`}
		>
			{(title || !readOnly) && (
				<div className="flex flex-wrap items-center justify-between gap-2">
					{title ? (
						<h4 className="text-sm font-semibold text-on-surface">
							{title}
							<span className="ml-2 font-normal text-text-light">
								{t("coach.plan.partTotal", { minutes: minutesText(minutes) })}
							</span>
						</h4>
					) : (
						<span />
					)}
					{!readOnly && (
						<div className="flex flex-wrap gap-2">
							<Button size="sm" variant="outline" onClick={onAddFromLibrary}>
								{t("coach.plan.addFromLibrary")}
							</Button>
							<CreateButton inSection label={t("coach.plan.addNew")} onClick={onAddNew} />
						</div>
					)}
				</div>
			)}
			{empty && (
				<p className="rounded-lg border border-dashed border-border px-3 py-4 text-center text-sm text-text-light">
					{t("coach.plan.emptyPart")}
				</p>
			)}
			<ul className="space-y-2 empty:hidden">{children}</ul>
		</section>
	);
}
