import { useDraggable } from "@dnd-kit/core";
import { useState } from "react";
import { Link } from "react-router";
import { fetchAthleteById } from "@/api/admin.ts";
import type { RosterEntryUpdate, TeamAthlete } from "@/api/teams.ts";
import { ArchivedBadge } from "@/components/ui";
import { t } from "@/i18n";
import { downloadExameMedico, isEligibleForExameMedico } from "@/utils/fillExameMedico.ts";
import { downloadModelo2 } from "@/utils/fillModelo2.ts";
import { RosterEntryDialog } from "./RosterEntryDialog";

interface AthleteChipProps {
	sport: string;
	athlete: TeamAthlete;
	teamId: string;
	teammates: TeamAthlete[];
	onRemove: (teamId: string, athleteId: string) => void;
	onUpdateRosterEntry: (teamId: string, athleteId: string, entry: RosterEntryUpdate) => void;
	showModelo2?: boolean;
	season?: string;
	level?: string;
}

export function AthleteChip({
	sport,
	athlete,
	teamId,
	teammates,
	onRemove,
	onUpdateRosterEntry,
	showModelo2,
	season,
	level,
}: Readonly<AthleteChipProps>) {
	const { attributes, listeners, setNodeRef, transform, isDragging } = useDraggable({
		id: `athlete-${athlete.id}`,
		data: { athleteId: athlete.id, athleteName: athlete.name, sourceTeamId: teamId },
	});
	const dragStyle = transform
		? { transform: `translate(${transform.x}px, ${transform.y}px)` }
		: undefined;
	const [editingJersey, setEditingJersey] = useState(false);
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
			});
		} finally {
			setDownloadingExameMedico(false);
		}
	};

	const handleRosterEntryConfirm = (entry: RosterEntryUpdate) => {
		onUpdateRosterEntry(teamId, athlete.id, entry);
		setEditingJersey(false);
	};

	return (
		<div
			ref={setNodeRef}
			style={dragStyle}
			className={`group flex items-center gap-2 rounded-lg border px-3 py-1.5 text-sm transition hover:border-primary/30 ${
				athlete.suspended
					? "border-status-danger-text/30 bg-status-danger-bg/50"
					: "border-border bg-bg-light"
			} ${isDragging ? "opacity-50 shadow-lg ring-2 ring-primary/30" : ""}`}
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
			<button
				type="button"
				onClick={() => setEditingJersey(true)}
				className="flex h-6 w-6 shrink-0 items-center justify-center rounded bg-primary/10 text-xs font-bold text-primary cursor-pointer hover:bg-primary/20"
				title={t("admin.teams.editNumber")}
			>
				{athlete.jerseyNumber ?? "–"}
			</button>
			{editingJersey && (
				<RosterEntryDialog
					sport={sport}
					athlete={athlete}
					teammates={teammates}
					onConfirm={handleRosterEntryConfirm}
					onCancel={() => setEditingJersey(false)}
				/>
			)}

			{/* Name */}
			<Link
				to={`/admin/atletas/${athlete.id}`}
				className="flex-1 truncate text-xs font-medium text-on-surface hover:text-primary hover:underline"
			>
				{athlete.name}
			</Link>

			{/* Suspended indicator */}
			{athlete.suspended && (
				<span
					className="shrink-0 rounded bg-status-danger-bg px-1 py-0.5 text-[9px] font-medium text-status-danger-text"
					title={t("admin.shared.statusSuspended")}
				>
					{t("admin.shared.statusSuspended")}
				</span>
			)}

			{/* Archived: only past seasons' teams keep archived athletes */}
			{athlete.archived && <ArchivedBadge className="shrink-0 text-[9px]" />}

			{/* Modelo 2 download */}
			{showModelo2 && (
				<button
					type="button"
					onClick={handleDownloadModelo2}
					disabled={downloadingPdf}
					className="invisible rounded p-0.5 text-text-light hover:text-primary group-hover:visible cursor-pointer disabled:opacity-50"
					title={t("admin.teams.downloadModelo2")}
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
					title={t("admin.teams.downloadExameMedico")}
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
				className="invisible rounded p-0.5 text-text-light hover:text-primary group-hover:visible cursor-pointer"
				title={t("admin.teams.removeFromTeam")}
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
