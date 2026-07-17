import { useState } from "react";
import { Link } from "react-router-dom";
import type { TeamAthlete } from "../../../../api/teams";

interface AthleteChipProps {
	athlete: TeamAthlete;
	teamId: string;
	onRemove: (teamId: string, athleteId: string) => void;
	onUpdateJersey: (teamId: string, athleteId: string, jersey: number | null) => void;
}

export function AthleteChip({ athlete, teamId, onRemove, onUpdateJersey }: AthleteChipProps) {
	const [editingJersey, setEditingJersey] = useState(false);
	const [jerseyInput, setJerseyInput] = useState(athlete.jerseyNumber?.toString() ?? "");

	const handleJerseySave = () => {
		const value = jerseyInput.trim() === "" ? null : Number.parseInt(jerseyInput, 10);
		if (value !== null && Number.isNaN(value)) return;
		onUpdateJersey(teamId, athlete.id, value);
		setEditingJersey(false);
	};

	const handleKeyDown = (e: React.KeyboardEvent) => {
		if (e.key === "Enter") handleJerseySave();
		if (e.key === "Escape") {
			setJerseyInput(athlete.jerseyNumber?.toString() ?? "");
			setEditingJersey(false);
		}
	};

	return (
		<div className="group flex items-center gap-2 rounded-lg border border-border bg-bg-light px-3 py-1.5 text-sm transition hover:border-primary/30">
			{/* Jersey number */}
			{editingJersey ? (
				<input
					type="number"
					value={jerseyInput}
					onChange={(e) => setJerseyInput(e.target.value)}
					onBlur={handleJerseySave}
					onKeyDown={handleKeyDown}
					className="w-8 rounded border border-primary/50 bg-white px-1 py-0.5 text-center text-xs font-bold text-primary focus:outline-none"
					min={1}
					max={99}
					// biome-ignore lint/a11y/noAutofocus: intentional UX for inline editing
					autoFocus
				/>
			) : (
				<button
					type="button"
					onClick={() => setEditingJersey(true)}
					className="flex h-6 w-6 shrink-0 items-center justify-center rounded bg-primary/10 text-xs font-bold text-primary cursor-pointer hover:bg-primary/20"
					title="Editar número"
				>
					{athlete.jerseyNumber ?? "–"}
				</button>
			)}

			{/* Name */}
			<Link
				to={`/admin/athletes/${athlete.id}`}
				className="flex-1 truncate text-xs font-medium text-gray-800 hover:text-primary hover:underline"
			>
				{athlete.name}
			</Link>

			{/* Remove button */}
			<button
				type="button"
				onClick={() => onRemove(teamId, athlete.id)}
				className="invisible rounded p-0.5 text-text-light hover:text-red-600 group-hover:visible cursor-pointer"
				title="Remover da equipa"
			>
				<svg
					className="h-3.5 w-3.5"
					fill="none"
					viewBox="0 0 24 24"
					stroke="currentColor"
					strokeWidth={2}
					aria-hidden="true"
				>
					<path strokeLinecap="round" strokeLinejoin="round" d="M6 18L18 6M6 6l12 12" />
				</svg>
			</button>
		</div>
	);
}
