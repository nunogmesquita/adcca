import { useState } from "react";
import { Link } from "react-router";
import type {
	CcExpiryNotification,
	ShopOrderNotification,
	TeamCcExpiryNotification,
} from "@/api/adminNotifications";
import type { CcExpiryStatus } from "@/api/athletes";
import { campEnrollmentPath } from "@/api/campRefunds";
import { Icon } from "@/components/ui";
import { Badge } from "@/components/ui/Badge";
import { Button } from "@/components/ui/Button";
import { CC_ALERT_FILTER } from "@/features/admin/athletes/athletes.config";
import { useAdminNotifications } from "@/hooks/useAdminNotifications";
import { useCcRenewalRequest } from "@/hooks/useCcRenewalRequest";
import { useEscapeKey } from "@/hooks/useEscapeKey";
import { useFestivity } from "@/hooks/useFestivity";
import { t } from "@/i18n";
import { formatDate } from "@/utils/dateUtils";
import { idDocumentLabel } from "@/utils/idDocuments";
import { kitLabel } from "@/utils/kitLabel";
import { money } from "@/utils/money";
import { ResolvableItems } from "./ResolvableItems";

/** A section a backend from before it existed does not send. */
const NO_ITEMS = { total: 0, items: [] } as const;

/** The bell dresses up for the season: a fir tree at Natal, an egg at Páscoa. Same meaning. */
const BELL_ICON = { natal: "park", pascoa: "egg", none: "notifications" } as const;

/**
 * Admin notification bell. Shows a badge with the number of items needing action and a panel with
 * one section per alert type: suspected duplicate athletes, coach-child discount claims and
 * expiring CCs.
 */
export function NotificationBell() {
	const { notifications, refresh } = useAdminNotifications();
	const [open, setOpen] = useState(false);
	const festivity = useFestivity();
	const {
		badgeCount,
		duplicates,
		ccExpiry,
		teamCcExpiry = NO_ITEMS,
		guardianCcExpiry = NO_ITEMS,
		waitlist,
		cancelledToSettle,
		parentArchived,
		parentReactivated = NO_ITEMS,
		kitsAbovePrice,
		parentChanges = NO_ITEMS,
		emailChangeRequests = NO_ITEMS,
		siblingClaims = NO_ITEMS,
		coachChildClaims = NO_ITEMS,
		educatorChildClaims = NO_ITEMS,
		gamesMissingResult = NO_ITEMS,
		campRefunds = NO_ITEMS,
		campBillingGaps = NO_ITEMS,
		feriasSiblingClaims = NO_ITEMS,
		feriasEducatorClaims = NO_ITEMS,
		shopOrders = NO_ITEMS,
		shopRefunds = NO_ITEMS,
	} = notifications;
	const isEmpty =
		duplicates.total === 0 &&
		ccExpiry.total === 0 &&
		teamCcExpiry.total === 0 &&
		guardianCcExpiry.total === 0 &&
		waitlist.total === 0 &&
		cancelledToSettle.total === 0 &&
		parentArchived.total === 0 &&
		parentReactivated.total === 0 &&
		kitsAbovePrice.total === 0 &&
		parentChanges.total === 0 &&
		emailChangeRequests.total === 0 &&
		siblingClaims.total === 0 &&
		coachChildClaims.total === 0 &&
		educatorChildClaims.total === 0 &&
		gamesMissingResult.total === 0 &&
		campRefunds.total === 0 &&
		campBillingGaps.total === 0 &&
		feriasSiblingClaims.total === 0 &&
		feriasEducatorClaims.total === 0 &&
		shopOrders.total === 0 &&
		shopRefunds.total === 0;
	const close = () => setOpen(false);
	useEscapeKey(open, close);

	return (
		<div className="relative">
			<button
				type="button"
				onClick={() => setOpen((o) => !o)}
				className="relative flex h-11 w-11 items-center justify-center text-text-light hover:text-primary transition cursor-pointer md:h-9 md:w-9 pointer-coarse:h-11 pointer-coarse:w-11"
				aria-label={t("admin.notifications.title")}
				aria-expanded={open}
			>
				{/* The count sits on the bell itself: on touch screens the button is a 44 px target, and
				    a badge on its corner drifted away from the icon. */}
				<span className="relative flex">
					<Icon name={BELL_ICON[festivity ?? "none"]} size={24} />
					{badgeCount > 0 && (
						<span className="absolute -right-2 -top-1.5 flex h-4 min-w-4 items-center justify-center rounded-full bg-primary px-1 text-[10px] font-semibold text-white">
							{badgeCount}
						</span>
					)}
				</span>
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
											<ResolvableItems
												kind="duplicates"
												notifications={notifications}
												onNavigate={close}
												onSettled={refresh}
											/>
										</ul>
									</section>
								)}
								{shopOrders.total > 0 && (
									<section>
										<SectionHeader
											title={t("admin.notifications.shopOrdersTitle")}
											total={shopOrders.total}
										/>
										<ul className="divide-y divide-border">
											{shopOrders.items.map((order) => (
												<ShopItem
													key={order.orderId}
													item={order}
													line={t("admin.notifications.shopOrderLine", {
														amount: money(order.amount),
													})}
													onNavigate={close}
												/>
											))}
										</ul>
									</section>
								)}
								{shopRefunds.total > 0 && (
									<section>
										<SectionHeader
											title={t("admin.notifications.shopRefundsTitle")}
											total={shopRefunds.total}
										/>
										<ul className="divide-y divide-border">
											{shopRefunds.items.map((refund) => (
												<ShopItem
													key={refund.refundId}
													item={refund}
													line={t("admin.notifications.shopRefundLine", {
														amount: money(refund.amount),
													})}
													onNavigate={close}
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
											<ResolvableItems
												kind="cancelledToSettle"
												notifications={notifications}
												onNavigate={close}
												onSettled={refresh}
											/>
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
											<ResolvableItems
												kind="emailChangeRequests"
												notifications={notifications}
												onNavigate={close}
												onSettled={refresh}
											/>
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
											<ResolvableItems
												kind="parentChanges"
												notifications={notifications}
												onNavigate={close}
												onSettled={refresh}
											/>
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
										["siblingClaims", siblingClaims, t("admin.notifications.siblingClaimsTitle")],
										[
											"coachChildClaims",
											coachChildClaims,
											t("admin.notifications.coachChildClaimsTitle"),
										],
										[
											"educatorChildClaims",
											educatorChildClaims,
											t("admin.notifications.educatorChildClaimsTitle"),
										],
									] as const
								).map(([kind, section, title]) =>
									section.total > 0 ? (
										<section key={kind}>
											<SectionHeader title={title} total={section.total} />
											<ul className="divide-y divide-border">
												<ResolvableItems
													kind={kind}
													notifications={notifications}
													onNavigate={close}
													onSettled={refresh}
												/>
											</ul>
										</section>
									) : null,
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
								{feriasEducatorClaims.total > 0 && (
									<section>
										<SectionHeader
											title={t("admin.notifications.feriasEducatorClaimsTitle")}
											total={feriasEducatorClaims.total}
										/>
										<ul className="divide-y divide-border">
											{feriasEducatorClaims.items.map((claim) => (
												<li key={claim.enrollmentId} className="px-4 py-3 text-sm">
													<Link
														to={`/admin/ferias-desportivas/${claim.enrollmentId}`}
														className="font-medium text-primary hover:underline"
														onClick={close}
													>
														{claim.childName}
													</Link>
													<p className="text-xs text-text-light">
														{t("admin.notifications.feriasEducatorClaimLine", {
															parent: claim.parentName,
															edition: claim.editionName,
														})}
													</p>
												</li>
											))}
										</ul>
									</section>
								)}
								{feriasSiblingClaims.total > 0 && (
									<section>
										<SectionHeader
											title={t("admin.notifications.feriasSiblingClaimsTitle")}
											total={feriasSiblingClaims.total}
										/>
										<ul className="divide-y divide-border">
											{feriasSiblingClaims.items.map((claim) => (
												<li key={claim.enrollmentId} className="px-4 py-3 text-sm">
													<Link
														to={`/admin/ferias-desportivas/${claim.enrollmentId}`}
														className="font-medium text-primary hover:underline"
														onClick={close}
													>
														{claim.childName}
													</Link>
													<p className="text-xs text-text-light">
														{t("admin.notifications.feriasSiblingClaimLine", {
															parent: claim.parentName,
															edition: claim.editionName,
														})}
													</p>
												</li>
											))}
										</ul>
									</section>
								)}
								{campBillingGaps.total > 0 && (
									<section>
										<SectionHeader
											title={t("admin.notifications.campBillingGapsTitle")}
											total={campBillingGaps.total}
										/>
										<ul className="divide-y divide-border">
											{campBillingGaps.items.map((gap) => (
												<li key={gap.enrollmentId} className="px-4 py-3 text-sm">
													<Link
														to={campEnrollmentPath(gap.kind, gap.enrollmentId)}
														className="font-medium text-primary hover:underline"
														onClick={close}
													>
														{gap.childName}
													</Link>
													<p className="text-xs text-text-light">
														{t("admin.notifications.campBillingGapLine", {
															parent: gap.parentName,
															edition: gap.editionName,
														})}
													</p>
												</li>
											))}
										</ul>
									</section>
								)}
								{campRefunds.total > 0 && (
									<section>
										<SectionHeader
											title={t("admin.notifications.campRefundsTitle")}
											total={campRefunds.total}
										/>
										<ul className="divide-y divide-border">
											{campRefunds.items.map((refund) => (
												<li key={refund.refundId} className="px-4 py-3 text-sm">
													<Link
														to={campEnrollmentPath(refund.kind, refund.enrollmentId)}
														className="font-medium text-primary hover:underline"
														onClick={close}
													>
														{refund.childName}
													</Link>
													<p className="text-xs text-text-light">
														{t("admin.notifications.campRefundLine", {
															amount: money(refund.amount),
															edition: refund.editionName,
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
								{parentReactivated.total > 0 && (
									<section>
										<SectionHeader
											title={t("admin.notifications.parentReactivatedTitle")}
											total={parentReactivated.total}
										/>
										<ul className="divide-y divide-border">
											{parentReactivated.items.map((item) => (
												<li key={item.parentId} className="px-4 py-3 text-sm">
													<Link
														to={`/admin/encarregados-educacao/${item.parentId}`}
														className="font-medium text-primary hover:underline"
														onClick={close}
													>
														{item.parentName}
													</Link>
													<p className="text-xs text-text-light">
														{t("admin.notifications.parentReactivatedLine", {
															date: formatDate(item.reactivatedAt),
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
								{guardianCcExpiry.total > 0 && (
									<section>
										<SectionHeader
											title={t("admin.notifications.guardianCcExpiryTitle")}
											total={guardianCcExpiry.total}
										/>
										<ul className="divide-y divide-border">
											{guardianCcExpiry.items.map((item) => (
												<CcExpiryPersonItem
													key={item.parentId}
													name={item.parentName}
													to={`/admin/encarregados-educacao/${item.parentId}`}
													ccValidity={item.ccValidity}
													status={item.status}
													document={idDocumentLabel(item.idDocumentType)}
													onNavigate={close}
												/>
											))}
										</ul>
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

/** A Loja order, by its number and buyer, opening the order. */
function ShopItem({
	item,
	line,
	onNavigate,
}: {
	item: ShopOrderNotification;
	line: string;
	onNavigate: () => void;
}) {
	return (
		<li className="px-4 py-3 text-sm">
			<Link
				to={`/admin/equipamentos/loja/${item.orderId}`}
				className="font-medium text-primary hover:underline"
				onClick={onNavigate}
			>
				{item.buyerName ? `${item.orderNumber}, ${item.buyerName}` : item.orderNumber}
			</Link>
			<p className="text-xs text-text-light">{line}</p>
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
	return (
		<CcExpiryPersonItem
			name={item.coachName}
			tag={item.kind === "STAFF" ? t("admin.notifications.teamStaffTag") : undefined}
			to={`/admin/equipa-tecnica/${item.coachId}`}
			ccValidity={item.ccValidity}
			status={item.status}
			onNavigate={onNavigate}
		/>
	);
}

/** "CC expirado a …", or with the document named: "Passaporte expirado a …". */
function expiryText(expired: boolean, date: string, document?: string): string {
	if (document) {
		return expired
			? t("admin.notifications.documentExpired", { document, date })
			: t("admin.notifications.documentExpiring", { document, date });
	}
	return expired
		? t("admin.notifications.ccExpired", { date })
		: t("admin.notifications.ccExpiring", { date });
}

/** A person whose document expired or expires soon, opening their page: a coach or a guardian. */
function CcExpiryPersonItem({
	name,
	tag,
	to,
	ccValidity,
	status,
	document,
	onNavigate,
}: {
	name: string;
	tag?: string;
	to: string;
	ccValidity: string;
	status: CcExpiryStatus;
	/** The document's name for an EE; a coach's is always the CC. */
	document?: string;
	onNavigate: () => void;
}) {
	const expired = status === "EXPIRED";
	const date = formatDate(ccValidity);
	return (
		<li className="px-4 py-3 space-y-1">
			<div className="flex items-center justify-between gap-2">
				<Link
					to={to}
					className="text-sm font-medium text-primary hover:underline"
					onClick={onNavigate}
				>
					{name}
					{tag && <span className="ml-2 text-xs font-normal text-text-light">{tag}</span>}
				</Link>
				{expired && <Badge variant="red">{t("admin.notifications.ccExpiredTag")}</Badge>}
			</div>
			<p className={`text-xs ${expired ? "text-status-danger-text" : "text-text-light"}`}>
				{expiryText(expired, date, document)}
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
	const ccRequest = useCcRenewalRequest(onRequested);
	const expired = item.status === "EXPIRED";
	const date = formatDate(item.ccValidity);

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
				{expired && <Badge variant="red">{t("admin.notifications.ccExpiredTag")}</Badge>}
			</div>
			<p className={`text-xs ${expired ? "text-status-danger-text" : "text-text-light"}`}>
				{expiryText(expired, date, idDocumentLabel(item.idDocumentType))}
			</p>
			<div className="flex flex-wrap items-center gap-x-3 gap-y-1 pt-1">
				{item.renewalRequestedAt && (
					<span className="text-xs text-text-light">
						{t("admin.notifications.ccRequestedOn", {
							date: formatDate(item.renewalRequestedAt),
						})}
					</span>
				)}
				<Button
					onClick={() => ccRequest.ask(item)}
					disabled={ccRequest.sendingId !== null}
					variant="link"
					size="sm"
				>
					{item.renewalRequestedAt
						? t("admin.notifications.ccResend")
						: t("admin.notifications.ccRequest")}
				</Button>
			</div>
			{ccRequest.notice && <p className="text-xs text-text-light">{ccRequest.notice.message}</p>}
			{ccRequest.dialog}
		</li>
	);
}
