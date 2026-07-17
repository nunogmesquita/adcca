import { useDraggable } from "@dnd-kit/core";

interface AvailableAthlete {
	id: string;
	name: string;
	birthDate: string;
	gender: string;
}

interface DraggableAthleteProps {
	athlete: AvailableAthlete;
}

export function DraggableAthlete({ athlete }: DraggableAthleteProps) {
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
			{...listeners}
			{...attributes}
			style={style}
			className={`flex items-center gap-2 rounded-lg border border-border bg-white px-3 py-2 text-sm transition cursor-grab active:cursor-grabbing select-none ${
				isDragging
					? "opacity-50 shadow-lg ring-2 ring-primary/30"
					: "hover:border-primary/50 hover:shadow-sm"
			}`}
		>
			<span className="flex h-5 w-5 items-center justify-center rounded-full bg-primary/10 text-[10px] font-bold text-primary">
				{athlete.gender}
			</span>
			<span className="flex-1 truncate text-xs font-medium text-gray-800">{athlete.name}</span>
			<span className="text-[10px] text-text-light">{formatAge(athlete.birthDate)}</span>
		</div>
	);
}

function formatAge(birthDate: string): string {
	const birth = new Date(birthDate);
	const now = new Date();
	let age = now.getFullYear() - birth.getFullYear();
	const monthDiff = now.getMonth() - birth.getMonth();
	if (monthDiff < 0 || (monthDiff === 0 && now.getDate() < birth.getDate())) {
		age--;
	}
	return `${age} anos`;
}
