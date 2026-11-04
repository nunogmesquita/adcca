import type { ParentChangeNotification } from "@/api/adminNotifications";
import { EntityLink } from "@/components/ui";
import { t } from "@/i18n";
import { formatDate } from "@/utils/dateUtils";

interface ParentChangeItemProps {
	change: ParentChangeNotification;
	onNavigate: () => void;
	onSeen: () => void;
}

/** One bell row: what a parent changed in the portal, until an admin marks it seen. */
export function ParentChangeItem({ change, onNavigate, onSeen }: Readonly<ParentChangeItemProps>) {
	const who = change.athleteName
		? `${change.parentName} (${change.athleteName})`
		: change.parentName;
	const fields = change.fields.map((f) => t(`parent.fields.${f as "name"}`) || f).join(", ");
	const line =
		change.kind === "CONSENT"
			? t("admin.notifications.parentChangeConsent", { who })
			: change.kind === "DOCUMENT"
				? t("admin.notifications.parentChangeDocument", { who })
				: t("admin.notifications.parentChangeLine", { who, fields });
	return (
		<li className="space-y-1 px-4 py-3">
			<EntityLink
				to={
					change.athleteId
						? `/admin/atletas/${change.athleteId}`
						: `/admin/encarregados-educacao/${change.parentId}`
				}
				onClick={onNavigate}
				className="text-sm font-medium text-primary"
			>
				{change.athleteName ?? change.parentName}
			</EntityLink>
			<p className="text-xs text-text-light">{line}</p>
			{change.outOfAgeGroup && (
				<p className="text-xs font-semibold text-status-warning-text">
					{t("admin.notifications.outOfAgeGroup")}
				</p>
			)}
			<div className="flex items-center justify-between">
				<span className="text-xs text-text-light">
					{change.createdAt ? formatDate(change.createdAt.slice(0, 10)) : ""}
				</span>
				<button
					type="button"
					onClick={onSeen}
					className="cursor-pointer text-xs font-medium text-primary hover:underline"
				>
					{t("admin.notifications.markSeen")}
				</button>
			</div>
		</li>
	);
}
