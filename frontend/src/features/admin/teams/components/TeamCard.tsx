import { useDroppable } from "@dnd-kit/core";
import { Fragment, useState } from "react";
import { Link } from "react-router";
import type { RosterEntryUpdate, Team, TeamAthlete } from "@/api/teams.ts";
import { EntityLink, ICONS, Icon } from "@/components/ui";
import { pt, t } from "@/i18n";
import { isEligibleForExameMedico } from "@/utils/fillExameMedico.ts";
import { AthleteChip } from "./AthleteChip";
import { ExameMedicoDialog } from "./ExameMedicoDialog";
import { Modelo2Dialog } from "./Modelo2Dialog";

interface TeamCardProps {
	team: Team;
	season?: string;
	onRemoveAthlete: (teamId: string, athleteId: string) => void;
	onUpdateRosterEntry: (teamId: string, athleteId: string, entry: RosterEntryUpdate) => void;
	onAddAthleteClick: (teamId: string) => void;
	onEditTeam: (team: Team) => void;
	onDeleteTeam: (team: Team) => void;
}

export function TeamCard({
	team,
	season,
	onRemoveAthlete,
	onUpdateRosterEntry,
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
			className={`rounded-xl border bg-surface p-4 transition-all ${
				isOver ? "border-primary ring-2 ring-primary/20 shadow-md" : "border-border"
			}`}
		>
			{/* Header */}
			<div className="flex items-start justify-between gap-2">
				<div className="min-w-0 flex-1">
					<h3 className="text-sm font-semibold text-on-surface">{team.name}</h3>
					<p className="text-xs text-text-light">
						{team.coaches.length > 0
							? team.coaches.map((c, i) => (
									<Fragment key={c.id}>
										{i > 0 && ", "}
										<EntityLink
											to={`/admin/equipa-tecnica/${c.id}`}
											onPointerDown={(e) => e.stopPropagation()}
										>
											{c.name}
										</EntityLink>
									</Fragment>
								))
							: t("common.noCoach")}
					</p>
				</div>
				<div className="flex shrink-0 items-center gap-1">
					{(team.sport === "Futsal" || team.sport === "Voleibol") && (
						<Link
							to={`/admin/jogos?vista=epoca&team=${team.id}`}
							className="rounded-md p-1.5 text-text-light hover:bg-bg-light hover:text-primary"
							aria-label={t("games.admin.teamLink", { team: team.name })}
							title={t("games.admin.nav")}
						>
							<Icon name="sports_soccer" size={18} />
						</Link>
					)}
					<Link
						to={`/admin/equipas/${team.id}/galeria`}
						className="rounded-md p-1.5 text-text-light hover:bg-bg-light hover:text-primary"
						aria-label={t("gallery.admin.teamLink", { team: team.name })}
						title={t("gallery.title")}
					>
						<Icon name="photo_library" size={18} />
					</Link>
					<button
						type="button"
						onClick={() => onEditTeam(team)}
						className="rounded-md p-1.5 text-text-light hover:bg-bg-light hover:text-primary cursor-pointer"
						aria-label={t("admin.teams.editTitle")}
					>
						<Icon name={ICONS.edit} size={18} />
					</button>
					<button
						type="button"
						onClick={() => onDeleteTeam(team)}
						className="rounded-md p-1.5 text-text-light hover:bg-status-danger-bg hover:text-status-danger-text cursor-pointer"
						aria-label={t("admin.teams.deleteTitle")}
					>
						<Icon name={ICONS.delete} size={18} />
					</button>
				</div>
			</div>

			{/* Schedule */}
			{team.schedule && team.schedule.length > 0 && (
				<div className="mt-2 flex flex-wrap gap-1.5">
					{team.schedule.map((slot) => (
						<span
							key={`${slot.weekday}-${slot.startTime}`}
							className="inline-flex items-center rounded bg-surface-container px-1.5 py-0.5 text-[10px] font-medium text-text-light"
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
						sport={team.sport}
						athlete={athlete}
						teamId={team.id}
						teammates={team.athletes}
						onRemove={onRemoveAthlete}
						onUpdateRosterEntry={onUpdateRosterEntry}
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
					<Icon name={ICONS.add} size={16} />
					{t("admin.teams.addAthlete")}
				</button>
				{isFutsal && team.athletes.length > 0 && (
					<button
						type="button"
						onClick={() => setShowModelo2Dialog(true)}
						className="flex items-center gap-1 rounded-lg border border-dashed border-border bg-surface px-3 py-2 text-xs font-medium text-text-light hover:border-primary hover:text-primary transition cursor-pointer"
						title={t("admin.teams.generateModelo2")}
					>
						<Icon name={ICONS.download} size={16} />
						{t("admin.teams.modelo2")}
					</button>
				)}
				{eligibleForExameMedico.length > 0 && (
					<button
						type="button"
						onClick={() => setShowExameMedicoDialog(true)}
						className="flex items-center gap-1 rounded-lg border border-dashed border-border bg-surface px-3 py-2 text-xs font-medium text-text-light hover:border-primary hover:text-primary transition cursor-pointer"
						title={t("admin.teams.generateExameMedico")}
					>
						<Icon name={ICONS.download} size={16} />
						{t("admin.teams.exameMedico")}
					</button>
				)}
			</div>

			{/* Footer: count */}
			<p className="mt-2 text-right text-[11px] text-text-light">
				{t("admin.teams.athleteCount", { count: String(team.athletes.length) })}
			</p>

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
					sport={team.sport}
					level={team.level}
					onClose={() => setShowExameMedicoDialog(false)}
				/>
			)}
		</div>
	);
}

function formatWeekday(weekday: string): string {
	const abbr = pt.data.weekdaysAbbr as Record<string, string>;
	return abbr[weekday] ?? weekday;
}
