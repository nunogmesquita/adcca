import type { AthleteActivity } from "@/api/athleteActivities";
import { Button, ICONS, Icon, StatusBadge } from "@/components/ui";
import { t } from "@/i18n";
import { activityName, teamText } from "./words";

interface ActivityRowProps {
	readonly activity: AthleteActivity;
	/** Left out while nothing can change, such as for an archived athlete. */
	readonly onEdit?: () => void;
	readonly onRemove?: () => void;
}

/** Where the athlete plays through this activity, or what it is waiting for. */
function detail({ status, teams, waitingFor, replaces, sport }: AthleteActivity): string {
	if (status === "WAITLISTED") {
		return replaces.length > 0
			? t("admin.athletes.activities.replaces", {
					activity: replaces.map(activityName).join(", "),
				})
			: t("admin.athletes.activities.noTeamYet");
	}
	const playsFor =
		teams.length > 0 ? teams.map(teamText).join(" · ") : t("admin.athletes.activities.noTeam");
	if (!waitingFor) return playsFor;
	const next = waitingFor.sport === sport ? waitingFor.level : activityName(waitingFor);
	return `${playsFor}. ${t("admin.athletes.activities.becomes", { activity: next })}`;
}

/** One activity of the athlete, with its teams and the buttons that change it. */
export function ActivityRow({ activity, onEdit, onRemove }: ActivityRowProps) {
	const name = activityName(activity);
	return (
		<li className="flex flex-wrap items-center gap-x-4 gap-y-1 py-3 first:pt-0 last:pb-0">
			<div className="min-w-0 flex-[1_1_17.5rem]">
				<div className="flex flex-wrap items-center gap-x-2 gap-y-1">
					<span className="font-semibold text-on-surface">{name}</span>
					<StatusBadge kind="enrollment" status={activity.status} />
				</div>
				<p className="mt-0.5 text-sm text-text-light">{detail(activity)}</p>
			</div>
			{(onEdit || onRemove) && (
				<div className="-ml-3.5 flex gap-1 sm:ml-0">
					{onEdit && (
						<Button
							variant="ghost"
							size="sm"
							onClick={onEdit}
							aria-label={t("admin.athletes.activities.edit", { activity: name })}
						>
							<Icon name={ICONS.edit} size={18} />
							{t("common.edit")}
						</Button>
					)}
					{onRemove && (
						<Button
							variant="ghostDanger"
							size="sm"
							onClick={onRemove}
							aria-label={t("admin.athletes.activities.remove", { activity: name })}
						>
							<Icon name={ICONS.remove} size={18} />
							{t("common.remove")}
						</Button>
					)}
				</div>
			)}
		</li>
	);
}
