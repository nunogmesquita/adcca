import { useDroppable } from "@dnd-kit/core";
import { useState } from "react";
import type { Team, TeamAthlete } from "@/api/teams.ts";
import { t } from "@/i18n";
import { isEligibleForExameMedico } from "@/utils/fillExameMedico.ts";
import { AthleteChip } from "./AthleteChip";
import { ExameMedicoDialog } from "./ExameMedicoDialog";
import { Modelo2Dialog } from "./Modelo2Dialog";

interface TeamCardProps {
	team: Team;
	season?: string;
	onRemoveAthlete: (teamId: string, athleteId: string) => void;
	onUpdateJersey: (teamId: string, athleteId: string, jersey: number | null) => void;
	onAddAthleteClick: (teamId: string) => void;
	onEditTeam: (team: Team) => void;
	onDeleteTeam: (team: Team) => void;
}

export function TeamCard({
	team,
	season,
	onRemoveAthlete,
	onUpdateJersey,
	onAddAthleteClick,
	onEditTeam,
	onDeleteTeam,
}: Readonly<TeamCardProps>) {
	const { isOver, setNodeRef } = useDroppable({
		id: `team-${team.id}`,
		data: { teamId: team.id },
	});
	const isFutsal = team.sport === "Futsal";
	const [showModelo2Dialog, setShowModelo2Dialog] = useState(false);
	const [showExameMedicoDialog, setShowExameMedicoDialog] = useState(false);

	const eligibleForExameMedico = team.athletes.filter((a) => isEligibleForExameMedico(a.birthDate));

	return (
		<div
			ref={setNodeRef}
			className={`rounded-xl border bg-white p-4 transition-all ${
				isOver ? "border-primary ring-2 ring-primary/20 shadow-md" : "border-border"
			}`}
		>
			{/* Header */}
			<div className="flex items-center justify-between">
				<div>
					<h3 className="text-sm font-semibold text-gray-800">{team.name}</h3>
					<p className="text-xs text-text-light">
						{team.coaches.length > 0
							? team.coaches.map((c) => c.name).join(", ")
							: t("common.noCoach")}
					</p>
				</div>
				<div className="flex items-center gap-1">
					<button
						type="button"
						onClick={() => onEditTeam(team)}
						className="rounded-md p-1.5 text-text-light hover:bg-bg-light hover:text-primary cursor-pointer"
						title={t("admin.teams.editTitle")}
					>
						<EditIcon />
					</button>
					<button
						type="button"
						onClick={() => onDeleteTeam(team)}
						className="rounded-md p-1.5 text-text-light hover:bg-red-50 hover:text-red-600 cursor-pointer"
						title={t("admin.teams.deleteTitle")}
					>
						<TrashIcon />
					</button>
				</div>
			</div>

			{/* Schedule */}
			{team.schedule && team.schedule.length > 0 && (
				<div className="mt-2 flex flex-wrap gap-1.5">
					{team.schedule.map((slot) => (
						<span
							key={`${slot.weekday}-${slot.startTime}`}
							className="inline-flex items-center rounded bg-gray-100 px-1.5 py-0.5 text-[10px] font-medium text-text-light"
						>
							{formatWeekday(slot.weekday)} {slot.startTime}–{slot.endTime}
						</span>
					))}
				</div>
			)}

			{/* Athletes */}
			<div className="mt-3 space-y-1.5">
				{team.athletes.length === 0 && (
					<p className="py-4 text-center text-xs text-text-light italic">
						{isOver ? t("admin.teams.dropHere") : t("admin.teams.dragToTeam")}
					</p>
				)}
				{team.athletes.map((athlete: TeamAthlete) => (
					<AthleteChip
						key={athlete.id}
						athlete={athlete}
						teamId={team.id}
						teammates={team.athletes}
						onRemove={onRemoveAthlete}
						onUpdateJersey={onUpdateJersey}
						showModelo2={isFutsal}
						season={season}
						level={team.level}
					/>
				))}
			</div>

			{/* Add button + Modelo 2 bulk */}
			<div className="mt-3 flex gap-2">
				<button
					type="button"
					onClick={() => onAddAthleteClick(team.id)}
					className="flex flex-1 items-center justify-center gap-1 rounded-lg border border-dashed border-border py-2 text-xs font-medium text-text-light hover:border-primary hover:text-primary transition cursor-pointer"
				>
					<PlusIcon />
					{t("admin.teams.addAthlete")}
				</button>
				{isFutsal && team.athletes.length > 0 && (
					<button
						type="button"
						onClick={() => setShowModelo2Dialog(true)}
						className="flex items-center gap-1 rounded-lg border border-dashed border-border bg-white px-3 py-2 text-xs font-medium text-text-light hover:border-primary hover:text-primary transition cursor-pointer"
						title={t("admin.teams.generateModelo2")}
					>
						<DownloadIcon />
						{t("admin.teams.modelo2")}
					</button>
				)}
				{eligibleForExameMedico.length > 0 && (
					<button
						type="button"
						onClick={() => setShowExameMedicoDialog(true)}
						className="flex items-center gap-1 rounded-lg border border-dashed border-border bg-white px-3 py-2 text-xs font-medium text-text-light hover:border-primary hover:text-primary transition cursor-pointer"
						title={t("admin.teams.generateExameMedico")}
					>
						<DownloadIcon />
						{t("admin.teams.exameMedico")}
					</button>
				)}
			</div>

			{/* Footer: count */}
			<p className="mt-2 text-right text-[11px] text-text-light">
				{team.athletes.length} atleta{team.athletes.length !== 1 ? "s" : ""}
			</p>

			{/* Calendar link */}
			{team.googleCalendarUrl && (
				<div className="mt-2 border-t border-border pt-2">
					<a
						href={team.googleCalendarUrl}
						target="_blank"
						rel="noopener noreferrer"
						className="inline-flex items-center gap-1 text-[11px] font-medium text-primary hover:underline"
					>
						<CalendarIcon />
						{t("admin.teams.openCalendar")}
					</a>
				</div>
			)}

			{showModelo2Dialog && (
				<Modelo2Dialog
					athletes={team.athletes}
					teamName={team.name}
					season={season}
					level={team.level}
					onClose={() => setShowModelo2Dialog(false)}
				/>
			)}
			{showExameMedicoDialog && (
				<ExameMedicoDialog
					athletes={team.athletes}
					teamName={team.name}
					onClose={() => setShowExameMedicoDialog(false)}
				/>
			)}
		</div>
	);
}

function formatWeekday(weekday: string): string {
	const map: Record<string, string> = {
		MONDAY: "Seg",
		TUESDAY: "Ter",
		WEDNESDAY: "Qua",
		THURSDAY: "Qui",
		FRIDAY: "Sex",
		SATURDAY: "Sáb",
		SUNDAY: "Dom",
	};
	return map[weekday] ?? weekday;
}

function EditIcon() {
	return (
		<svg
			className="h-4 w-4"
			fill="none"
			viewBox="0 0 24 24"
			stroke="currentColor"
			strokeWidth={2}
			aria-hidden="true"
		>
			<path
				strokeLinecap="round"
				strokeLinejoin="round"
				d="M11 5H6a2 2 0 00-2 2v11a2 2 0 002 2h11a2 2 0 002-2v-5m-1.414-9.414a2 2 0 112.828 2.828L11.828 15H9v-2.828l8.586-8.586z"
			/>
		</svg>
	);
}

function TrashIcon() {
	return (
		<svg
			className="h-4 w-4"
			fill="none"
			viewBox="0 0 24 24"
			stroke="currentColor"
			strokeWidth={2}
			aria-hidden="true"
		>
			<path
				strokeLinecap="round"
				strokeLinejoin="round"
				d="M19 7l-.867 12.142A2 2 0 0116.138 21H7.862a2 2 0 01-1.995-1.858L5 7m5 4v6m4-6v6m1-10V4a1 1 0 00-1-1h-4a1 1 0 00-1 1v3M4 7h16"
			/>
		</svg>
	);
}

function DownloadIcon() {
	return (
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
	);
}

function PlusIcon() {
	return (
		<svg
			className="h-3.5 w-3.5"
			fill="none"
			viewBox="0 0 24 24"
			stroke="currentColor"
			strokeWidth={2}
			aria-hidden="true"
		>
			<path strokeLinecap="round" strokeLinejoin="round" d="M12 4v16m8-8H4" />
		</svg>
	);
}

function CalendarIcon() {
	return (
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
				d="M8 7V3m8 4V3m-9 8h10M5 21h14a2 2 0 002-2V7a2 2 0 00-2-2H5a2 2 0 00-2 2v12a2 2 0 002 2z"
			/>
		</svg>
	);
}
