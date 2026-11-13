import { useState } from "react";
import {
	type DiscountClaimKind,
	type DiscountClaimNotification,
	rejectDiscountClaim,
} from "@/api/adminNotifications";
import type { Coach } from "@/api/coaches";
import { CoachTypeahead } from "@/components/form";
import { Alert, Button, Dialog, DialogFooter, EntityLink } from "@/components/ui";
import { LinkCoachChildDialog } from "@/features/admin/coaches/components/LinkCoachChildDialog";
import { t } from "@/i18n";

interface DiscountClaimItemProps {
	kind: DiscountClaimKind;
	claim: DiscountClaimNotification;
	onNavigate: () => void;
	/** Called once the claim is settled, so the bell reloads. */
	onSettled: () => void;
}

/**
 * One bell row: a discount the parent declared on the enrolment form that the records do not
 * confirm. A sibling is linked on the athlete's page; a coach is linked here, with the discount
 * ticked. Either way the admin can also say there is none.
 */
export function DiscountClaimItem({
	kind,
	claim,
	onNavigate,
	onSettled,
}: Readonly<DiscountClaimItemProps>) {
	const [picking, setPicking] = useState(false);
	const [coach, setCoach] = useState<Coach | null>(null);
	const [busy, setBusy] = useState(false);
	const [error, setError] = useState<string | null>(null);
	const sibling = kind === "SIBLING";

	async function reject() {
		setBusy(true);
		setError(null);
		try {
			await rejectDiscountClaim(claim.athleteId, kind);
			onSettled();
		} catch {
			setError(t("admin.notifications.claimError"));
			setBusy(false);
		}
	}

	return (
		<li className="space-y-1 px-4 py-3">
			<EntityLink
				to={`/admin/atletas/${claim.athleteId}`}
				onClick={onNavigate}
				className="text-sm font-medium text-primary"
			>
				{claim.athleteName}
			</EntityLink>
			<p className="text-xs text-text-light">
				{sibling
					? t("admin.notifications.siblingClaimLine", { parent: claim.parentName })
					: t("admin.notifications.coachChildClaimLine", { parent: claim.parentName })}
			</p>
			{error && <Alert>{error}</Alert>}
			<div className="flex flex-wrap items-center gap-x-4 gap-y-1">
				{sibling ? (
					<EntityLink
						to={`/admin/atletas/${claim.athleteId}`}
						onClick={onNavigate}
						className="text-xs font-medium text-primary"
					>
						{t("admin.notifications.linkSibling")}
					</EntityLink>
				) : (
					<button
						type="button"
						onClick={() => setPicking(true)}
						className="cursor-pointer text-xs font-medium text-primary hover:underline"
					>
						{t("admin.notifications.linkCoach")}
					</button>
				)}
				<button
					type="button"
					onClick={reject}
					disabled={busy}
					className="cursor-pointer text-xs font-medium text-text-light hover:underline disabled:opacity-50"
				>
					{sibling ? t("admin.notifications.noSibling") : t("admin.notifications.notCoachChild")}
				</button>
			</div>

			<Dialog
				open={picking && coach === null}
				onClose={() => setPicking(false)}
				title={t("admin.notifications.pickCoachTitle")}
				description={t("admin.notifications.pickCoachMessage", { athlete: claim.athleteName })}
			>
				<CoachTypeahead onSelect={setCoach} />
				<DialogFooter>
					<Button variant="secondary" onClick={() => setPicking(false)}>
						{t("common.cancel")}
					</Button>
				</DialogFooter>
			</Dialog>
			{coach && (
				<LinkCoachChildDialog
					coach={coach}
					athlete={{ id: claim.athleteId, name: claim.athleteName }}
					discountChecked
					onCancel={() => setCoach(null)}
					onLinked={() => {
						setCoach(null);
						setPicking(false);
						onSettled();
					}}
				/>
			)}
		</li>
	);
}
