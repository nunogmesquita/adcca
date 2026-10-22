import { Link } from "react-router";
import type { CoachChildClaim } from "@/api/adminNotifications";
import { t } from "@/i18n";

interface CoachChildClaimItemProps {
	claim: CoachChildClaim;
	onNavigate: () => void;
	onApprove: () => void;
	onDismiss: () => void;
}

/** One bell row: a parent claiming the coach-child discount, approved or refused in one click. */
export function CoachChildClaimItem({
	claim,
	onNavigate,
	onApprove,
	onDismiss,
}: Readonly<CoachChildClaimItemProps>) {
	return (
		<li className="space-y-2 px-4 py-3">
			<Link
				to={`/admin/encarregados-educacao/${claim.parentId}`}
				onClick={onNavigate}
				className="text-sm font-medium text-primary hover:underline"
			>
				{claim.parentName}
			</Link>
			<p className="text-xs text-text-light">{t("admin.notifications.coachChildLine")}</p>
			<div className="flex gap-3">
				<button
					type="button"
					onClick={onApprove}
					className="cursor-pointer text-xs font-medium text-primary hover:underline"
				>
					{t("admin.notifications.coachChildApprove")}
				</button>
				<button
					type="button"
					onClick={onDismiss}
					className="cursor-pointer text-xs font-medium text-text-light transition hover:text-primary"
				>
					{t("admin.notifications.coachChildDismiss")}
				</button>
			</div>
		</li>
	);
}
