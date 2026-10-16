import type { TeamStaffMember } from "@/api/coachTeams";
import { Avatar } from "@/components/ui/Avatar";
import { Badge } from "@/components/ui/Badge";
import { t } from "@/i18n";
import { initials } from "@/utils/initials";

interface StaffMemberCardProps {
	readonly member: TeamStaffMember;
	/** The signed-in coach: marked, and not allowed to remove themselves. */
	readonly isSelf: boolean;
	readonly onEditFunctions: () => void;
	readonly onRemove: () => void;
}

/** One person on the team's technical staff, with the functions they hold. */
export function StaffMemberCard({
	member,
	isSelf,
	onEditFunctions,
	onRemove,
}: StaffMemberCardProps) {
	return (
		<li className="flex flex-col gap-3 rounded-xl border border-border bg-surface p-4 sm:flex-row sm:items-center">
			<div className="flex min-w-0 flex-1 items-center gap-3">
				<Avatar
					initial={initials(member.name)}
					photoUrl={member.photoUrl}
					alt=""
					size="md"
					className="h-12 w-12 shrink-0 text-base"
				/>
				<div className="min-w-0">
					<p className="flex flex-wrap items-center gap-x-2 gap-y-1">
						<span className="truncate text-sm font-semibold text-on-surface">{member.name}</span>
						{isSelf && <Badge variant="primary">{t("coach.staff.you")}</Badge>}
						{member.kind === "STAFF" && <Badge variant="gray">{t("coach.staff.noLogin")}</Badge>}
					</p>
					<ul className="mt-1.5 flex flex-wrap gap-1.5">
						{member.functions.map((entry) => (
							<li
								key={entry.function}
								className="rounded bg-surface-container px-2 py-0.5 text-xs font-medium text-on-surface-variant"
							>
								{entry.function === "OUTRO" && entry.label
									? entry.label
									: t(`coach.staff.function.${entry.function}`)}
							</li>
						))}
					</ul>
					{member.phone && <p className="mt-1.5 text-xs text-text-light">{member.phone}</p>}
				</div>
			</div>
			<div className="flex gap-2 sm:shrink-0">
				<button
					type="button"
					onClick={onEditFunctions}
					className="inline-flex min-h-11 flex-1 cursor-pointer items-center justify-center gap-1.5 rounded-lg border border-border px-3 text-sm font-medium text-on-surface transition hover:bg-surface-dim sm:flex-none"
				>
					<span className="material-symbols-outlined text-[18px]" aria-hidden="true">
						edit
					</span>
					{t("coach.staff.editFunctions")}
				</button>
				{!isSelf && (
					<button
						type="button"
						onClick={onRemove}
						aria-label={`${t("coach.staff.remove")}: ${member.name}`}
						className="inline-flex min-h-11 min-w-11 cursor-pointer items-center justify-center rounded-lg border border-border text-text-muted transition hover:border-status-danger-text/40 hover:text-status-danger-text"
					>
						<span className="material-symbols-outlined text-[20px]" aria-hidden="true">
							person_remove
						</span>
					</button>
				)}
			</div>
		</li>
	);
}
