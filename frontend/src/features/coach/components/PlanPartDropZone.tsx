import { useDroppable } from "@dnd-kit/core";
import type { ReactNode } from "react";
import type { UtPart } from "@/api/coachLibrary";

interface PlanPartDropZoneProps {
	readonly part: UtPart;
	readonly children: ReactNode;
}

/** A part of the training an exercise can be dragged into; it lands at the end. */
export function PlanPartDropZone({ part, children }: PlanPartDropZoneProps) {
	const { isOver, setNodeRef } = useDroppable({ id: `part:${part}` });
	return (
		<div
			ref={setNodeRef}
			className={`space-y-3 rounded-xl transition-colors ${isOver ? "bg-primary/5" : ""}`}
		>
			{children}
		</div>
	);
}
