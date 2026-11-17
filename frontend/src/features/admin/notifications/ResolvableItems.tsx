import { useState } from "react";
import { Link } from "react-router";
import {
	type AdminNotifications,
	applyEmailChange,
	type CancelledToSettleNotification,
	markParentChangeSeen,
	rejectEmailChange,
} from "@/api/adminNotifications";
import { type DuplicateReview, dismissDuplicateReview } from "@/api/duplicateReviews";
import { t } from "@/i18n";
import { formatDate } from "@/utils/dateUtils";
import { DiscountClaimItem } from "./DiscountClaimItem";
import { EmailChangeRequestItem } from "./EmailChangeRequestItem";
import { MergeAthletesDialog } from "./MergeAthletesDialog";
import { ParentChangeItem } from "./ParentChangeItem";
import { SettleInvoicesDialog } from "./SettleInvoicesDialog";

/** The notification kinds an admin settles from the row itself, in the bell and on the dashboard. */
export type ResolvableKind =
	| "duplicates"
	| "cancelledToSettle"
	| "emailChangeRequests"
	| "parentChanges"
	| "siblingClaims"
	| "coachChildClaims";

interface ResolvableItemsProps {
	kind: ResolvableKind;
	notifications: AdminNotifications;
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
						<button
							type="button"
							onClick={() => setSettling(item)}
							className="cursor-pointer text-xs font-medium text-primary transition hover:underline"
						>
							{t("admin.notifications.settleAction")}
						</button>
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
			{(kind === "siblingClaims" || kind === "coachChildClaims") &&
				notifications[kind]?.items.map((claim) => (
					<DiscountClaimItem
						key={claim.athleteId}
						kind={kind === "siblingClaims" ? "SIBLING" : "COACH_CHILD"}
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
			{sameId && (
				<span className="inline-block rounded-full bg-status-danger-bg px-2 py-0.5 text-[10px] font-semibold uppercase text-status-danger-text">
					{t("admin.notifications.sameIdTag")}
				</span>
			)}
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
				<button
					type="button"
					onClick={onMerge}
					className="cursor-pointer text-xs font-medium text-primary transition hover:underline"
				>
					{t("admin.notifications.merge")}
				</button>
				<button
					type="button"
					onClick={onDismiss}
					className="cursor-pointer text-xs font-medium text-text-light transition hover:text-primary"
				>
					{t("admin.notifications.dismiss")}
				</button>
			</div>
		</li>
	);
}
