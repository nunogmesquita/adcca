import { useDraggable } from "@dnd-kit/core";
import { Link } from "react-router";
import { t } from "@/i18n";
import { parseLocalDate } from "@/utils/dateUtils";

interface AvailableAthlete {
	id: string;
	name: string;
	birthDate: string;
	gender: string;
}

interface DraggableAthleteProps {
	athlete: AvailableAthlete;
}

export function DraggableAthlete({ athlete }: Readonly<DraggableAthleteProps>) {
	const { attributes, listeners, setNodeRef, transform, isDragging } = useDraggable({
		id: `athlete-${athlete.id}`,
		data: { athleteId: athlete.id, athleteName: athlete.name },
	});

	const style = transform
		? { transform: `translate(${transform.x}px, ${transform.y}px)` }
		: undefined;

	return (
		<div
			ref={setNodeRef}
			style={style}
			className={`flex items-center gap-2 rounded-lg border border-border bg-surface px-3 py-2 text-sm transition ${
				isDragging
					? "opacity-50 shadow-lg ring-2 ring-primary/30"
					: "hover:border-primary/50 hover:shadow-sm"
			}`}
		>
			{/* Drag handle */}
			<button
				type="button"
				{...listeners}
				{...attributes}
				className="cursor-grab active:cursor-grabbing text-text-light hover:text-text-muted shrink-0 border-0 bg-transparent p-0"
				title={t("admin.teams.drag")}
				aria-label={t("admin.teams.dragAthlete")}
			>
				<svg className="h-3.5 w-3.5" viewBox="0 0 10 16" fill="currentColor" aria-hidden="true">
					<circle cx="2" cy="2" r="1.5" />
					<circle cx="8" cy="2" r="1.5" />
					<circle cx="2" cy="8" r="1.5" />
					<circle cx="8" cy="8" r="1.5" />
					<circle cx="2" cy="14" r="1.5" />
					<circle cx="8" cy="14" r="1.5" />
				</svg>
			</button>
			<span className="flex h-5 w-5 items-center justify-center rounded-full bg-primary/10 text-[10px] font-bold text-primary">
				{athlete.gender}
			</span>
			<Link
				to={`/admin/atletas/${athlete.id}`}
				className="flex-1 truncate text-xs font-medium text-on-surface hover:text-primary hover:underline"
			>
				{athlete.name}
			</Link>
			<span className="text-[10px] text-text-light">{formatAge(athlete.birthDate)}</span>
		</div>
	);
}

function formatAge(birthDate: string): string {
	const birth = parseLocalDate(birthDate);
	const now = new Date();
	let age = now.getFullYear() - birth.getFullYear();
	const monthDiff = now.getMonth() - birth.getMonth();
	if (monthDiff < 0 || (monthDiff === 0 && now.getDate() < birth.getDate())) {
		age--;
	}
	return `${age} anos`;
}
