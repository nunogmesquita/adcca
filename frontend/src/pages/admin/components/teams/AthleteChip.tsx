import { useDraggable } from "@dnd-kit/core";
import { useState } from "react";
import { Link } from "react-router-dom";
import { fetchAthleteById } from "../../../../api/admin";
import type { TeamAthlete } from "../../../../api/teams";
import { downloadExameMedico, isEligibleForExameMedico } from "../../../../utils/fillExameMedico";
import { downloadModelo2 } from "../../../../utils/fillModelo2";

interface AthleteChipProps {
	athlete: TeamAthlete;
	teamId: string;
	onRemove: (teamId: string, athleteId: string) => void;
	onUpdateJersey: (teamId: string, athleteId: string, jersey: number | null) => void;
	showModelo2?: boolean;
	season?: string;
	level?: string;
}

export function AthleteChip({
	athlete,
	teamId,
	onRemove,
	onUpdateJersey,
	showModelo2,
	season,
	level,
}: AthleteChipProps) {
	const { attributes, listeners, setNodeRef, transform, isDragging } = useDraggable({
		id: `athlete-${athlete.id}`,
		data: { athleteId: athlete.id, athleteName: athlete.name, sourceTeamId: teamId },
	});
	const dragStyle = transform
		? { transform: `translate(${transform.x}px, ${transform.y}px)` }
		: undefined;
	const [editingJersey, setEditingJersey] = useState(false);
	const [jerseyInput, setJerseyInput] = useState(athlete.jerseyNumber?.toString() ?? "");
	const [downloadingPdf, setDownloadingPdf] = useState(false);
	const [downloadingExameMedico, setDownloadingExameMedico] = useState(false);

	const handleDownloadModelo2 = async () => {
		setDownloadingPdf(true);
		try {
			const full = await fetchAthleteById(athlete.id);
			await downloadModelo2({
				athleteName: full.name,
				birthDate: full.birthDate,
				gender: full.gender,
				nif: full.nif,
				cc: full.cc,
				niss: full.niss,
				healthNumber: full.healthNumber,
				address: full.address,
				zipCode: full.zipCode,
				city: full.city,
				phone: full.phone,
				parentName: full.parent.name,
				parentPhone: full.parent.phone,
				parentEmail: full.parent.email,
				parentRelation: full.parent.relation,
				jerseyNumber: athlete.jerseyNumber,
				season,
				level,
			});
		} finally {
			setDownloadingPdf(false);
		}
	};

	const handleDownloadExameMedicoClick = async () => {
		setDownloadingExameMedico(true);
		try {
			const full = await fetchAthleteById(athlete.id);
			await downloadExameMedico({
				athleteName: full.name,
				birthDate: full.birthDate,
				cc: full.cc,
				address: full.address,
				zipCode: full.zipCode,
				city: full.city,
				phone: full.phone,
				parentPhone: full.parent.phone,
				level,
			});
		} finally {
			setDownloadingExameMedico(false);
		}
	};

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
		<div
			ref={setNodeRef}
			style={dragStyle}
			className={`group flex items-center gap-2 rounded-lg border border-border bg-bg-light px-3 py-1.5 text-sm transition hover:border-primary/30 ${
				isDragging ? "opacity-50 shadow-lg ring-2 ring-primary/30" : ""
			}`}
		>
			{/* Drag handle */}
			<button
				type="button"
				{...listeners}
				{...attributes}
				className="cursor-grab active:cursor-grabbing text-text-light hover:text-gray-500 shrink-0 border-0 bg-transparent p-0"
				title="Arrastar"
				aria-label="Arrastar atleta"
			>
				<svg className="h-3 w-3" viewBox="0 0 10 16" fill="currentColor" aria-hidden="true">
					<circle cx="2" cy="2" r="1.5" />
					<circle cx="8" cy="2" r="1.5" />
					<circle cx="2" cy="8" r="1.5" />
					<circle cx="8" cy="8" r="1.5" />
					<circle cx="2" cy="14" r="1.5" />
					<circle cx="8" cy="14" r="1.5" />
				</svg>
			</button>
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
				to={`/admin/atletas/${athlete.id}`}
				className="flex-1 truncate text-xs font-medium text-gray-800 hover:text-primary hover:underline"
			>
				{athlete.name}
			</Link>

			{/* Modelo 2 download */}
			{showModelo2 && (
				<button
					type="button"
					onClick={handleDownloadModelo2}
					disabled={downloadingPdf}
					className="invisible rounded p-0.5 text-text-light hover:text-primary group-hover:visible cursor-pointer disabled:opacity-50"
					title="Descarregar Modelo 2"
				>
					<svg
						className="h-3.5 w-3.5"
						fill="none"
						viewBox="0 0 24 24"
						stroke="currentColor"
						strokeWidth={2}
						aria-hidden="true"
					>
						<path
							strokeLinecap="round"
							strokeLinejoin="round"
							d="M12 10v6m0 0l-3-3m3 3l3-3M3 17V7a2 2 0 012-2h6l2 2h6a2 2 0 012 2v8a2 2 0 01-2 2H5a2 2 0 01-2-2z"
						/>
					</svg>
				</button>
			)}

			{/* Exame Médico download */}
			{isEligibleForExameMedico(athlete.birthDate) && (
				<button
					type="button"
					onClick={handleDownloadExameMedicoClick}
					disabled={downloadingExameMedico}
					className="invisible rounded p-0.5 text-text-light hover:text-green-600 group-hover:visible cursor-pointer disabled:opacity-50"
					title="Descarregar Exame Médico"
				>
					<svg
						className="h-3.5 w-3.5"
						fill="none"
						viewBox="0 0 24 24"
						stroke="currentColor"
						strokeWidth={2}
						aria-hidden="true"
					>
						<path
							strokeLinecap="round"
							strokeLinejoin="round"
							d="M9 12h6m-6 4h6m2 5H7a2 2 0 01-2-2V5a2 2 0 012-2h5.586a1 1 0 01.707.293l5.414 5.414a1 1 0 01.293.707V19a2 2 0 01-2 2z"
						/>
					</svg>
				</button>
			)}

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
