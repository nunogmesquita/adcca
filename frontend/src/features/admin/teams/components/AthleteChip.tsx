import { useDraggable } from "@dnd-kit/core";
import { useState } from "react";
import { fetchAthleteById } from "@/api/admin.ts";
import type { RosterEntryUpdate, TeamAthlete } from "@/api/teams.ts";
import { ArchivedBadge, EntityLink, ICONS, Icon } from "@/components/ui";
import { Badge } from "@/components/ui/Badge";
import { t } from "@/i18n";
import { downloadExameMedico, isEligibleForExameMedico } from "@/utils/fillExameMedico.ts";
import { downloadModelo2 } from "@/utils/fillModelo2.ts";
import { genderKey } from "@/utils/genderKey";
import { hasJerseyNumbers } from "@/utils/sportRules";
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
				idDocumentType: full.idDocumentType,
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
				sport,
				level,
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
				<Icon name={ICONS.drag} size={14} />
			</button>
			{/* Jersey number: only sports that use shirt numbers, or the dialog would be empty */}
			{hasJerseyNumbers(sport) && (
				<button
					type="button"
					onClick={() => setEditingJersey(true)}
					className="flex h-6 w-6 shrink-0 items-center justify-center rounded bg-primary/10 text-xs font-bold text-primary cursor-pointer hover:bg-primary/20 pointer-coarse:h-11 pointer-coarse:w-11"
					title={t("admin.teams.editNumber")}
					aria-label={t("admin.teams.editNumber")}
				>
					{athlete.jerseyNumber ?? "–"}
				</button>
			)}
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
			<EntityLink
				to={`/admin/atletas/${athlete.id}`}
				className="flex-1 truncate text-xs font-medium text-on-surface"
			>
				{athlete.name}
			</EntityLink>

			{/* Suspended indicator */}
			{athlete.suspended && (
				<Badge
					variant="red"
					className="shrink-0 text-[9px]"
					title={t(`gendered.${genderKey(athlete.gender)}.suspended`)}
				>
					{t(`gendered.${genderKey(athlete.gender)}.suspended`)}
				</Badge>
			)}

			{/* Archived: only past seasons' teams keep archived athletes */}
			{athlete.archived && (
				<ArchivedBadge className="shrink-0 text-[9px]" gender={athlete.gender} />
			)}

			{/* Modelo 2 download */}
			{showModelo2 && (
				<button
					type="button"
					onClick={handleDownloadModelo2}
					disabled={downloadingPdf}
					className="rounded p-0.5 text-text-light opacity-0 transition-opacity hover:text-primary focus-visible:opacity-100 group-hover:opacity-100 group-focus-within:opacity-100 pointer-coarse:p-2 pointer-coarse:opacity-100 cursor-pointer disabled:opacity-50"
					aria-label={t("admin.teams.downloadModelo2")}
					title={t("admin.teams.downloadModelo2")}
				>
					<Icon name={ICONS.download} size={16} />
				</button>
			)}

			{/* Exame Médico download */}
			{isEligibleForExameMedico(athlete.birthDate) && (
				<button
					type="button"
					onClick={handleDownloadExameMedicoClick}
					disabled={downloadingExameMedico}
					className="rounded p-0.5 text-text-light opacity-0 transition-opacity hover:text-primary focus-visible:opacity-100 group-hover:opacity-100 group-focus-within:opacity-100 pointer-coarse:p-2 pointer-coarse:opacity-100 cursor-pointer disabled:opacity-50"
					aria-label={t("admin.teams.downloadExameMedico")}
					title={t("admin.teams.downloadExameMedico")}
				>
					<Icon name={ICONS.medicalExam} size={16} />
				</button>
			)}

			{/* Remove button */}
			<button
				type="button"
				onClick={() => onRemove(teamId, athlete.id)}
				className="rounded p-0.5 text-text-light opacity-0 transition-opacity hover:text-primary focus-visible:opacity-100 group-hover:opacity-100 group-focus-within:opacity-100 pointer-coarse:p-2 pointer-coarse:opacity-100 cursor-pointer"
				aria-label={t("admin.teams.removeFromTeam")}
				title={t("admin.teams.removeFromTeam")}
			>
				<Icon name={ICONS.remove} size={16} />
			</button>
		</div>
	);
}
