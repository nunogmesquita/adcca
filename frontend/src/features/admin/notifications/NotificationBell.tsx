import { useState } from "react";
import { Link } from "react-router";
import {
	applyEmailChange,
	type CancelledToSettleNotification,
	type CcExpiryNotification,
	markParentChangeSeen,
	rejectEmailChange,
	requestCcRenewal,
	type TeamCcExpiryNotification,
} from "@/api/adminNotifications";
import { type DuplicateReview, dismissDuplicateReview } from "@/api/duplicateReviews";
import { apiErrorMessage } from "@/api/http";
import { Icon } from "@/components/ui";
import { CC_ALERT_FILTER } from "@/features/admin/athletes/athletes.config";
import { useAdminNotifications } from "@/hooks/useAdminNotifications";
import { t } from "@/i18n";
import { formatDate } from "@/utils/dateUtils";
import { kitLabel } from "@/utils/kitLabel";
import { money } from "@/utils/money";
import { DiscountClaimItem } from "./DiscountClaimItem";
import { EmailChangeRequestItem } from "./EmailChangeRequestItem";
import { MergeAthletesDialog } from "./MergeAthletesDialog";
import { ParentChangeItem } from "./ParentChangeItem";
import { SettleInvoicesDialog } from "./SettleInvoicesDialog";

/** A section a backend from before it existed does not send. */
const NO_ITEMS = { total: 0, items: [] } as const;

/**
 * Admin notification bell. Shows a badge with the number of items needing action and a panel with
 * one section per alert type: suspected duplicate athletes, coach-child discount claims and
 * expiring CCs.
 */
export function NotificationBell() {
	const { notifications, refresh } = useAdminNotifications();
	const [open, setOpen] = useState(false);
	const [mergingId, setMergingId] = useState<string | null>(null);
	const [settling, setSettling] = useState<CancelledToSettleNotification | null>(null);
	const {
		badgeCount,
		duplicates,
		ccExpiry,
		teamCcExpiry = NO_ITEMS,
		waitlist,
		cancelledToSettle,
		parentArchived,
		kitsAbovePrice,
		parentChanges = NO_ITEMS,
		emailChangeRequests = NO_ITEMS,
		siblingClaims = NO_ITEMS,
		coachChildClaims = NO_ITEMS,
		gamesMissingResult = NO_ITEMS,
	} = notifications;
	const isEmpty =
		duplicates.total === 0 &&
		ccExpiry.total === 0 &&
		teamCcExpiry.total === 0 &&
		waitlist.total === 0 &&
		cancelledToSettle.total === 0 &&
		parentArchived.total === 0 &&
		kitsAbovePrice.total === 0 &&
		parentChanges.total === 0 &&
		emailChangeRequests.total === 0 &&
		siblingClaims.total === 0 &&
		coachChildClaims.total === 0 &&
		gamesMissingResult.total === 0;
	const close = () => setOpen(false);

	async function handleDismiss(id: string) {
		await dismissDuplicateReview(id);
		await refresh();
	}

	async function handleClaim(id: string, action: (id: string) => Promise<void>) {
		await action(id);
		await refresh();
	}

	return (
		<div className="relative">
			<button
				type="button"
				onClick={() => setOpen((o) => !o)}
				className="relative flex h-8 w-8 items-center justify-center rounded-full text-text-light hover:text-primary transition cursor-pointer"
				aria-label={t("admin.notifications.title")}
			>
				<Icon name="notifications" size={24} />
				{badgeCount > 0 && (
					<span className="absolute -right-0.5 -top-0.5 flex h-4 min-w-4 items-center justify-center rounded-full bg-primary px-1 text-[10px] font-semibold text-white">
						{badgeCount}
					</span>
				)}
			</button>

			{open && (
				<>
					<button
						type="button"
						aria-hidden="true"
						tabIndex={-1}
						className="fixed inset-0 z-30 cursor-default"
						onClick={() => setOpen(false)}
					/>
					<div className="fixed inset-x-4 top-14 z-40 max-h-[calc(100dvh-5rem)] overflow-y-auto rounded-xl border border-border bg-surface shadow-xl sm:absolute sm:inset-x-auto sm:right-0 sm:top-auto sm:mt-2 sm:max-h-[32rem] sm:w-80">
						{isEmpty ? (
							<p className="px-4 py-6 text-center text-xs text-text-light">
								{t("admin.notifications.empty")}
							</p>
						) : (
							<>
								{duplicates.total > 0 && (
									<section>
										<SectionHeader
											title={t("admin.notifications.duplicatesTitle")}
											total={duplicates.total}
										/>
										<ul className="divide-y divide-border">
											{duplicates.items.map((r) => (
												<DuplicateItem
													key={r.id}
													review={r}
													onNavigate={close}
													onDismiss={() => handleDismiss(r.id)}
													onMerge={() => setMergingId(r.id)}
												/>
											))}
										</ul>
									</section>
								)}
								{waitlist.total > 0 && (
									<section>
										<SectionHeader
											title={t("admin.notifications.waitlistTitle", { count: waitlist.total })}
											total={waitlist.total}
										/>
										<ul className="divide-y divide-border">
											{waitlist.items.map((item) => (
												<li key={item.enrollmentId} className="px-4 py-3 text-sm">
													<Link
														to={`/admin/atletas/${item.athleteId}`}
														className="font-medium text-primary hover:underline"
														onClick={close}
													>
														{item.athleteName}
													</Link>
													<p className="text-xs text-text-light">
														{t("admin.notifications.waitlistLine", {
															activity: item.activity,
															position: item.position,
														})}
													</p>
												</li>
											))}
										</ul>
									</section>
								)}
								{cancelledToSettle.total > 0 && (
									<section>
										<SectionHeader
											title={t("admin.notifications.settleTitle")}
											total={cancelledToSettle.total}
										/>
										<ul className="divide-y divide-border">
											{cancelledToSettle.items.map((item) => (
												<li key={item.enrollmentId} className="px-4 py-3 space-y-1 text-sm">
													<Link
														to={`/admin/atletas/${item.athleteId}`}
														className="font-medium text-primary hover:underline"
														onClick={close}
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
														className="text-xs font-medium text-primary hover:underline transition cursor-pointer"
													>
														{t("admin.notifications.settleAction")}
													</button>
												</li>
											))}
										</ul>
									</section>
								)}
								{emailChangeRequests.total > 0 && (
									<section>
										<SectionHeader
											title={t("admin.notifications.emailRequestsTitle")}
											total={emailChangeRequests.total}
										/>
										<ul className="divide-y divide-border">
											{emailChangeRequests.items.map((r) => (
												<EmailChangeRequestItem
													key={r.id}
													request={r}
													onNavigate={close}
													onApply={async () => {
														await applyEmailChange(r.id);
														await refresh();
													}}
													onReject={async (reason) => {
														await rejectEmailChange(r.id, reason);
														await refresh();
													}}
												/>
											))}
										</ul>
									</section>
								)}
								{parentChanges.total > 0 && (
									<section>
										<SectionHeader
											title={t("admin.notifications.parentChangesTitle")}
											total={parentChanges.total}
										/>
										<ul className="divide-y divide-border">
											{parentChanges.items.map((c) => (
												<ParentChangeItem
													key={c.id}
													change={c}
													onNavigate={close}
													onSeen={() => handleClaim(c.id, markParentChangeSeen)}
												/>
											))}
										</ul>
									</section>
								)}
								{kitsAbovePrice.total > 0 && (
									<section>
										<SectionHeader
											title={t("admin.notifications.kitsAbovePriceTitle")}
											total={kitsAbovePrice.total}
										/>
										<ul className="divide-y divide-border">
											{kitsAbovePrice.items.map((kit) => (
												<li key={kit.name} className="px-4 py-3 text-sm">
													<Link
														to="/admin/equipamentos?config=kits"
														className="font-medium text-primary hover:underline"
														onClick={close}
													>
														{kitLabel(kit.name)}
													</Link>
													<p className="text-xs text-text-light">
														{t("admin.notifications.kitsAbovePriceLine", {
															price: money(kit.price),
															total: money(kit.itemsTotal),
														})}
													</p>
												</li>
											))}
										</ul>
									</section>
								)}
								{(
									[
										["SIBLING", siblingClaims, t("admin.notifications.siblingClaimsTitle")],
										[
											"COACH_CHILD",
											coachChildClaims,
											t("admin.notifications.coachChildClaimsTitle"),
										],
									] as const
								).map(
									([kind, section, title]) =>
										section.total > 0 && (
											<section key={kind}>
												<SectionHeader title={title} total={section.total} />
												<ul className="divide-y divide-border">
													{section.items.map((claim) => (
														<DiscountClaimItem
															key={claim.athleteId}
															kind={kind}
															claim={claim}
															onNavigate={close}
															onSettled={refresh}
														/>
													))}
												</ul>
											</section>
										),
								)}
								{gamesMissingResult.total > 0 && (
									<section>
										<SectionHeader
											title={t("admin.notifications.gamesMissingResultTitle")}
											total={gamesMissingResult.total}
										/>
										<ul className="divide-y divide-border">
											{gamesMissingResult.items.map((game) => (
												<li key={game.eventId} className="px-4 py-3 text-sm">
													<Link
														to={`/admin/jogos?vista=epoca&team=${game.teamId}`}
														className="font-medium text-primary hover:underline"
														onClick={close}
													>
														{game.sport}, {game.teamName}
													</Link>
													<p className="text-xs text-text-light">
														{t("admin.notifications.gamesMissingResultLine", {
															opponent: game.opponent,
															date: new Intl.DateTimeFormat("pt-PT", {
																day: "numeric",
																month: "long",
																timeZone: "Europe/Lisbon",
															}).format(new Date(game.startsAt)),
														})}
													</p>
												</li>
											))}
										</ul>
									</section>
								)}
								{parentArchived.total > 0 && (
									<section>
										<SectionHeader
											title={t("admin.notifications.parentArchivedTitle")}
											total={parentArchived.total}
										/>
										<ul className="divide-y divide-border">
											{parentArchived.items.map((item) => (
												<li key={item.athleteId} className="px-4 py-3 text-sm">
													<Link
														to={`/admin/atletas/${item.athleteId}`}
														className="font-medium text-primary hover:underline"
														onClick={close}
													>
														{item.athleteName}
													</Link>
													<p className="text-xs text-text-light">
														{t("admin.notifications.parentArchivedLine", {
															date: formatDate(item.archivedAt),
														})}
													</p>
												</li>
											))}
										</ul>
									</section>
								)}
								{ccExpiry.total > 0 && (
									<section>
										<SectionHeader
											title={t("admin.notifications.ccExpiryTitle")}
											total={ccExpiry.total}
										/>
										<ul className="divide-y divide-border">
											{ccExpiry.items.map((item) => (
												<CcExpiryItem
													key={item.athleteId}
													item={item}
													onNavigate={close}
													onRequested={refresh}
												/>
											))}
										</ul>
										{ccExpiry.total > ccExpiry.items.length && (
											<Link
												to={`/admin/atletas?cc=${CC_ALERT_FILTER}`}
												onClick={close}
												className="block border-t border-border px-4 py-3 text-center text-xs font-medium text-primary hover:underline"
											>
												{t("admin.notifications.viewAll", { count: ccExpiry.total })}
											</Link>
										)}
									</section>
								)}
								{teamCcExpiry.total > 0 && (
									<section>
										<SectionHeader
											title={t("admin.notifications.teamCcExpiryTitle")}
											total={teamCcExpiry.total}
										/>
										<ul className="divide-y divide-border">
											{teamCcExpiry.items.map((item) => (
												<TeamCcExpiryItem key={item.coachId} item={item} onNavigate={close} />
											))}
										</ul>
									</section>
								)}
							</>
						)}
					</div>
				</>
			)}
			{settling && (
				<SettleInvoicesDialog
					enrollmentId={settling.enrollmentId}
					athleteName={settling.athleteName}
					activity={settling.activity}
					onClose={() => setSettling(null)}
					onSettled={async () => {
						setSettling(null);
						await refresh();
					}}
				/>
			)}
			{mergingId && (
				<MergeAthletesDialog
					reviewId={mergingId}
					onClose={() => setMergingId(null)}
					onMerged={async () => {
						setMergingId(null);
						close();
						await refresh();
					}}
				/>
			)}
		</div>
	);
}

function SectionHeader({ title, total }: { title: string; total: number }) {
	return (
		<div className="sticky top-0 flex items-center justify-between border-b border-border bg-surface px-4 py-3">
			<h3 className="text-sm font-semibold text-on-surface">{title}</h3>
			<span className="text-xs text-text-light">{total}</span>
		</div>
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
		<li className="px-4 py-3 space-y-2">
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
					className="text-xs font-medium text-primary hover:underline transition cursor-pointer"
				>
					{t("admin.notifications.merge")}
				</button>
				<button
					type="button"
					onClick={onDismiss}
					className="text-xs font-medium text-text-light hover:text-primary transition cursor-pointer"
				>
					{t("admin.notifications.dismiss")}
				</button>
			</div>
		</li>
	);
}

function TeamCcExpiryItem({
	item,
	onNavigate,
}: {
	item: TeamCcExpiryNotification;
	onNavigate: () => void;
}) {
	const expired = item.status === "EXPIRED";
	const date = formatDate(item.ccValidity);
	return (
		<li className="px-4 py-3 space-y-1">
			<div className="flex items-center justify-between gap-2">
				<Link
					to={`/admin/equipa-tecnica/${item.coachId}`}
					className="text-sm font-medium text-primary hover:underline"
					onClick={onNavigate}
				>
					{item.coachName}
					{item.kind === "STAFF" && (
						<span className="ml-2 text-xs font-normal text-text-light">
							{t("admin.notifications.teamStaffTag")}
						</span>
					)}
				</Link>
				{expired && (
					<span className="rounded-full bg-status-danger-bg px-2 py-0.5 text-[10px] font-semibold uppercase text-status-danger-text">
						{t("admin.notifications.ccExpiredTag")}
					</span>
				)}
			</div>
			<p className={`text-xs ${expired ? "text-status-danger-text" : "text-text-light"}`}>
				{expired
					? t("admin.notifications.ccExpired", { date })
					: t("admin.notifications.ccExpiring", { date })}
			</p>
		</li>
	);
}

function CcExpiryItem({
	item,
	onNavigate,
	onRequested,
}: {
	item: CcExpiryNotification;
	onNavigate: () => void;
	onRequested: () => Promise<void>;
}) {
	const [sending, setSending] = useState(false);
	const [notice, setNotice] = useState<string | null>(null);
	const expired = item.status === "EXPIRED";
	const date = formatDate(item.ccValidity);

	async function handleRequest() {
		setSending(true);
		setNotice(null);
		try {
			const result = await requestCcRenewal(item.athleteId);
			if (!result.emailSent) setNotice(t("admin.notifications.ccRequestEmailDisabled"));
			await onRequested();
		} catch (err) {
			setNotice(apiErrorMessage(err, t("admin.notifications.ccRequestFailed")));
		}
		setSending(false);
	}

	return (
		<li className="px-4 py-3 space-y-1">
			<div className="flex items-center justify-between gap-2">
				<Link
					to={`/admin/atletas/${item.athleteId}`}
					className="text-sm font-medium text-primary hover:underline"
					onClick={onNavigate}
				>
					{item.athleteName}
				</Link>
				{expired && (
					<span className="rounded-full bg-status-danger-bg px-2 py-0.5 text-[10px] font-semibold uppercase text-status-danger-text">
						{t("admin.notifications.ccExpiredTag")}
					</span>
				)}
			</div>
			<p className={`text-xs ${expired ? "text-status-danger-text" : "text-text-light"}`}>
				{expired
					? t("admin.notifications.ccExpired", { date })
					: t("admin.notifications.ccExpiring", { date })}
			</p>
			<div className="flex flex-wrap items-center gap-x-3 gap-y-1 pt-1">
				{item.renewalRequestedAt && (
					<span className="text-xs text-text-light">
						{t("admin.notifications.ccRequestedOn", {
							date: formatDate(item.renewalRequestedAt),
						})}
					</span>
				)}
				<button
					type="button"
					onClick={handleRequest}
					disabled={sending}
					className="text-xs font-medium text-primary hover:underline transition cursor-pointer disabled:opacity-50"
				>
					{item.renewalRequestedAt
						? t("admin.notifications.ccResend")
						: t("admin.notifications.ccRequest")}
				</button>
			</div>
			{notice && <p className="text-xs text-text-light">{notice}</p>}
		</li>
	);
}
