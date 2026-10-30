import { useState } from "react";
import type { CoachChildClaim } from "@/api/adminNotifications";
import type { Coach } from "@/api/coaches";
import { CoachTypeahead } from "@/components/form";
import { EntityLink } from "@/components/ui";
import { t } from "@/i18n";

interface CoachChildClaimItemProps {
	claim: CoachChildClaim;
	onNavigate: () => void;
	onApprove: (coachId?: string) => void;
	onDismiss: () => void;
}

/** One bell row: a parent claiming the coach-child discount, approved or refused in one click. */
export function CoachChildClaimItem({
	claim,
	onNavigate,
	onApprove,
	onDismiss,
}: Readonly<CoachChildClaimItemProps>) {
	const [coach, setCoach] = useState<Coach | null>(null);

	return (
		<li className="space-y-2 px-4 py-3">
			<EntityLink
				to={`/admin/encarregados-educacao/${claim.parentId}`}
				onClick={onNavigate}
				className="text-sm font-medium text-primary"
			>
				{claim.parentName}
			</EntityLink>
			<p className="text-xs text-text-light">{t("admin.notifications.coachChildLine")}</p>
			<p className="text-xs text-text-light">{t("admin.notifications.coachChildCoach")}</p>
			<CoachTypeahead value={coach} onSelect={setCoach} onClear={() => setCoach(null)} />
			<div className="flex gap-3">
				<button
					type="button"
					onClick={() => onApprove(coach?.id)}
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
