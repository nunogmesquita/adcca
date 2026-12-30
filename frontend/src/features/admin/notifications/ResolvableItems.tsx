import { useState } from "react";
import { Link } from "react-router";
import {
	type AlertKind,
	type AlertSections,
	applyEmailChange,
	type CancelledToSettleNotification,
	type DiscountClaimKind,
	markParentChangeSeen,
	rejectEmailChange,
} from "@/api/adminNotifications";
import { type DuplicateReview, dismissDuplicateReview } from "@/api/duplicateReviews";
import { Badge } from "@/components/ui/Badge";
import { Button } from "@/components/ui/Button";
import { t } from "@/i18n";
import { formatDate } from "@/utils/dateUtils";
import { DiscountClaimItem } from "./DiscountClaimItem";
import { EmailChangeRequestItem } from "./EmailChangeRequestItem";
import { MergeAthletesDialog } from "./MergeAthletesDialog";
import { ParentChangeItem } from "./ParentChangeItem";
import { SettleInvoicesDialog } from "./SettleInvoicesDialog";

/** The bell sections of discounts a parent declared, by the kind of discount. */
const CLAIM_KINDS = {
	siblingClaims: "SIBLING",
	coachChildClaims: "COACH_CHILD",
	educatorChildClaims: "EDUCATOR_CHILD",
} as const satisfies Record<string, DiscountClaimKind>;

/** The notification kinds an admin settles from the row itself, in the bell and on the dashboard. */
const RESOLVABLE_KINDS = [
	"duplicates",
	"cancelledToSettle",
	"emailChangeRequests",
	"parentChanges",
	"siblingClaims",
	"coachChildClaims",
	"educatorChildClaims",
] as const satisfies readonly AlertKind[];

export type ResolvableKind = (typeof RESOLVABLE_KINDS)[number];

export const isResolvable = (kind: AlertKind): kind is ResolvableKind =>
	(RESOLVABLE_KINDS as readonly AlertKind[]).includes(kind);

interface ResolvableItemsProps {
	kind: ResolvableKind;
	notifications: AlertSections;
	/** Called when a row's link is followed, so a floating panel can close. */
	onNavigate?: () => void;
	/** Called after an action settles a row, so its source reloads. */
	onSettled: () => void | Promise<void>;
}

/**
 * The rows of one resolvable notification kind, each with its own actions (merge, settle, apply,
 * link, mark seen...). Renders `<li>` rows: the caller supplies the `<ul>`.
 */
export function ResolvableItems({
	kind,
	notifications,
	onNavigate = () => {},
	onSettled,
}: Readonly<ResolvableItemsProps>) {
	const [mergingId, setMergingId] = useState<string | null>(null);
	const [settling, setSettling] = useState<CancelledToSettleNotification | null>(null);

	async function act(action: () => Promise<void>) {
		await action();
		await onSettled();
	}

	return (
		<>
			{kind === "duplicates" &&
				notifications.duplicates?.items.map((r) => (
					<DuplicateItem
						key={r.id}
						review={r}
						onNavigate={onNavigate}
						onDismiss={() => act(() => dismissDuplicateReview(r.id))}
						onMerge={() => setMergingId(r.id)}
					/>
				))}
			{kind === "cancelledToSettle" &&
				notifications.cancelledToSettle?.items.map((item) => (
					<li key={item.enrollmentId} className="space-y-1 px-4 py-3 text-sm">
						<Link
							to={`/admin/atletas/${item.athleteId}`}
							className="font-medium text-primary hover:underline"
							onClick={onNavigate}
						>
							{item.athleteName}
						</Link>
						<p className="text-xs text-text-light">
							{t("admin.notifications.settleLine", {
								activity: item.activity,
								date: formatDate(item.cancelledAt),
							})}
						</p>
						<p className="text-xs text-text-light">
							{t("admin.notifications.settleInvoices", { count: item.invoiceCount })}
						</p>
						<Button onClick={() => setSettling(item)} variant="link" size="sm">
							{t("admin.notifications.settleAction")}
						</Button>
					</li>
				))}
			{kind === "emailChangeRequests" &&
				notifications.emailChangeRequests?.items.map((r) => (
					<EmailChangeRequestItem
						key={r.id}
						request={r}
						onNavigate={onNavigate}
						onApply={() => act(() => applyEmailChange(r.id))}
						onReject={(reason) => act(() => rejectEmailChange(r.id, reason))}
					/>
				))}
			{kind === "parentChanges" &&
				notifications.parentChanges?.items.map((c) => (
					<ParentChangeItem
						key={c.id}
						change={c}
						onNavigate={onNavigate}
						onSeen={() => act(() => markParentChangeSeen(c.id))}
					/>
				))}
			{kind in CLAIM_KINDS &&
				notifications[kind as keyof typeof CLAIM_KINDS]?.items.map((claim) => (
					<DiscountClaimItem
						key={claim.athleteId}
						kind={CLAIM_KINDS[kind as keyof typeof CLAIM_KINDS]}
						claim={claim}
						onNavigate={onNavigate}
						onSettled={onSettled}
					/>
				))}

			{settling && (
				<SettleInvoicesDialog
					enrollmentId={settling.enrollmentId}
					athleteName={settling.athleteName}
					activity={settling.activity}
					onClose={() => setSettling(null)}
					onSettled={async () => {
						setSettling(null);
						await onSettled();
					}}
				/>
			)}
			{mergingId && (
				<MergeAthletesDialog
					reviewId={mergingId}
					onClose={() => setMergingId(null)}
					onMerged={async () => {
						setMergingId(null);
						onNavigate();
						await onSettled();
					}}
				/>
			)}
		</>
	);
}

function DuplicateItem({
	review,
	onNavigate,
	onDismiss,
	onMerge,
}: {
	review: DuplicateReview;
	onNavigate: () => void;
	onDismiss: () => void;
	onMerge: () => void;
}) {
	const sameId = review.matchType === "CONFIDENT";
	return (
		<li className="space-y-2 px-4 py-3">
			{sameId && <Badge variant="red">{t("admin.notifications.sameIdTag")}</Badge>}
			<p className="text-xs text-text-light">
				{sameId ? t("admin.notifications.sameIdLine") : t("admin.notifications.duplicateLine")}
			</p>
			<div className="flex flex-col gap-1 text-sm">
				<Link
					to={`/admin/atletas/${review.newAthleteId}`}
					className="font-medium text-primary hover:underline"
					onClick={onNavigate}
				>
					{review.newAthleteName}
				</Link>
				<Link
					to={`/admin/atletas/${review.matchedAthleteId}`}
					className="font-medium text-primary hover:underline"
					onClick={onNavigate}
				>
					{review.matchedAthleteName}
				</Link>
			</div>
			<div className="flex gap-4">
				<Button onClick={onMerge} variant="link" size="sm">
					{t("admin.notifications.merge")}
				</Button>
				<Button onClick={onDismiss} variant="linkMuted" size="sm">
					{t("admin.notifications.dismiss")}
				</Button>
			</div>
		</li>
	);
}
