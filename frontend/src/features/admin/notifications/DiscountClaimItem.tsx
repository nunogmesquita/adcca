import { useState } from "react";
import {
	confirmEducatorChildClaim,
	type DiscountClaimKind,
	type DiscountClaimNotification,
	rejectDiscountClaim,
} from "@/api/adminNotifications";
import type { Coach } from "@/api/coaches";
import { CoachTypeahead } from "@/components/form";
import { Alert, Button, Dialog, DialogFooter, EntityLink } from "@/components/ui";
import { LinkCoachChildDialog } from "@/features/admin/coaches/components/LinkCoachChildDialog";
import { t } from "@/i18n";
import { genderKey } from "@/utils/genderKey";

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
 * ticked. Either way the admin can also say there is none. An educator's child already has the
 * discount: the admin confirms it or takes it away.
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
	const educator = kind === "EDUCATOR_CHILD";

	async function settle(action: () => Promise<void>) {
		setBusy(true);
		setError(null);
		try {
			await action();
			onSettled();
		} catch {
			setError(t("admin.notifications.claimError"));
			setBusy(false);
		}
	}
	const reject = () => settle(() => rejectDiscountClaim(claim.athleteId, kind));

	if (educator) {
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
					{t("admin.notifications.educatorChildClaimLine", { parent: claim.parentName })}
				</p>
				{error && <Alert>{error}</Alert>}
				<div className="flex flex-wrap items-center gap-x-4 gap-y-1">
					<Button
						onClick={() => settle(() => confirmEducatorChildClaim(claim.athleteId))}
						disabled={busy}
						variant="link"
						size="sm"
					>
						{t("admin.notifications.confirmEducatorChild")}
					</Button>
					<Button onClick={reject} disabled={busy} variant="linkMuted" size="sm">
						{t("admin.notifications.notEducatorChild")}
					</Button>
				</div>
			</li>
		);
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
					: t(`gendered.${genderKey(claim.athleteGender)}.coachChildClaimLine`, {
							parent: claim.parentName,
						})}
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
					<Button onClick={() => setPicking(true)} variant="link" size="sm">
						{t("admin.notifications.linkCoach")}
					</Button>
				)}
				<Button onClick={reject} disabled={busy} variant="linkMuted" size="sm">
					{sibling
						? t("admin.notifications.noSibling")
						: t(`gendered.${genderKey(claim.athleteGender)}.notCoachChild`)}
				</Button>
			</div>

			<Dialog
				open={picking && coach === null}
				onClose={() => setPicking(false)}
				title={t("admin.notifications.pickCoachTitle")}
				description={t(`gendered.${genderKey(claim.athleteGender)}.pickCoachMessage`, {
					athlete: claim.athleteName,
				})}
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
					athlete={{ id: claim.athleteId, name: claim.athleteName, gender: claim.athleteGender }}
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
