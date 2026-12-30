import { type ReactNode, useState } from "react";
import { Link } from "react-router";
import type {
	AdminNotifications,
	AlertItems,
	AlertSections,
	CcExpiryNotification,
} from "@/api/adminNotifications";
import type { CcExpiryStatus } from "@/api/athletes";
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
import { money } from "@/utils/money";
import { ALERT_LINKS, type AlertLink, type LinkedKind } from "./alertLinks";
import { ResolvableItems, type ResolvableKind } from "./ResolvableItems";

const GAME_DAY = new Intl.DateTimeFormat("pt-PT", {
	day: "numeric",
	month: "long",
	timeZone: "Europe/Lisbon",
});

/** The bell dresses up for the season: a fir tree at Natal, an egg at Páscoa. Same meaning. */
const BELL_ICON = { natal: "park", pascoa: "egg", none: "notifications" } as const;

/**
 * Admin notification bell. Shows a badge with the number of items needing action and a panel with
 * one section per kind of alert that has something in it.
 */
export function NotificationBell() {
	const { notifications, refresh } = useAdminNotifications();
	const { badgeCount } = notifications;
	const [open, setOpen] = useState(false);
	const festivity = useFestivity();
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
						<BellSections notifications={notifications} onNavigate={close} onSettled={refresh} />
					</div>
				</>
			)}
		</div>
	);
}

interface BellSectionsProps {
	readonly notifications: AdminNotifications;
	/** Called when a row's link is followed, so the panel closes. */
	readonly onNavigate: () => void;
	/** Called after an action settles a row, so the bell reloads. */
	readonly onSettled: () => Promise<void>;
}

/** The alerts there are, one section per kind; a kind with none is left out. */
function BellSections({ notifications: found, onNavigate, onSettled }: BellSectionsProps) {
	/** A kind the admin settles from the row itself. */
	const settled = (kind: ResolvableKind, title: string) => (
		<BellSection key={kind} title={title} total={found[kind]?.total}>
			<ResolvableItems
				kind={kind}
				notifications={found}
				onNavigate={onNavigate}
				onSettled={onSettled}
			/>
		</BellSection>
	);

	/** A kind whose rows open a page, each with a line that says what is to be done there. */
	function linked<K extends LinkedKind>(
		kind: K,
		title: string,
		line: (item: AlertItems[K]) => string,
	) {
		const bell: AlertSections = found;
		const section = bell[kind];
		return (
			<BellSection key={kind} title={title} total={section?.total}>
				{section?.items.map((item) => {
					const { id, name, to } = ALERT_LINKS[kind](item);
					return (
						<li key={id} className="px-4 py-3 text-sm">
							<Link
								to={to}
								className="font-medium text-primary hover:underline"
								onClick={onNavigate}
							>
								{name}
							</Link>
							<p className="text-xs text-text-light">{line(item)}</p>
						</li>
					);
				})}
			</BellSection>
		);
	}

	const { ccExpiry, guardianCcExpiry, teamCcExpiry, waitlist } = found;
	const sections = [
		settled("duplicates", t("admin.notifications.duplicatesTitle")),
		linked("shopOrders", t("admin.notifications.shopOrdersTitle"), (order) =>
			t("admin.notifications.shopOrderLine", { amount: money(order.amount) }),
		),
		linked("shopRefunds", t("admin.notifications.shopRefundsTitle"), (refund) =>
			t("admin.notifications.shopRefundLine", { amount: money(refund.amount) }),
		),
		linked(
			"waitlist",
			t("admin.notifications.waitlistTitle", { count: waitlist?.total ?? 0 }),
			({ activity, position }) => t("admin.notifications.waitlistLine", { activity, position }),
		),
		settled("cancelledToSettle", t("admin.notifications.settleTitle")),
		settled("emailChangeRequests", t("admin.notifications.emailRequestsTitle")),
		settled("parentChanges", t("admin.notifications.parentChangesTitle")),
		linked("kitsAbovePrice", t("admin.notifications.kitsAbovePriceTitle"), (kit) =>
			t("admin.notifications.kitsAbovePriceLine", {
				price: money(kit.price),
				total: money(kit.itemsTotal),
			}),
		),
		settled("siblingClaims", t("admin.notifications.siblingClaimsTitle")),
		settled("coachChildClaims", t("admin.notifications.coachChildClaimsTitle")),
		settled("educatorChildClaims", t("admin.notifications.educatorChildClaimsTitle")),
		linked("gamesMissingResult", t("admin.notifications.gamesMissingResultTitle"), (game) =>
			t("admin.notifications.gamesMissingResultLine", {
				opponent: game.opponent,
				date: GAME_DAY.format(new Date(game.startsAt)),
			}),
		),
		linked("feriasEducatorClaims", t("admin.notifications.feriasEducatorClaimsTitle"), (claim) =>
			t("admin.notifications.feriasEducatorClaimLine", {
				parent: claim.parentName,
				edition: claim.editionName,
			}),
		),
		linked("feriasSiblingClaims", t("admin.notifications.feriasSiblingClaimsTitle"), (claim) =>
			t("admin.notifications.feriasSiblingClaimLine", {
				parent: claim.parentName,
				edition: claim.editionName,
			}),
		),
		linked("campBillingGaps", t("admin.notifications.campBillingGapsTitle"), (gap) =>
			t("admin.notifications.campBillingGapLine", {
				parent: gap.parentName,
				edition: gap.editionName,
			}),
		),
		linked("campRefunds", t("admin.notifications.campRefundsTitle"), (refund) =>
			t("admin.notifications.campRefundLine", {
				amount: money(refund.amount),
				edition: refund.editionName,
			}),
		),
		linked("parentArchived", t("admin.notifications.parentArchivedTitle"), ({ archivedAt }) =>
			t("admin.notifications.parentArchivedLine", { date: formatDate(archivedAt) }),
		),
		linked("parentReactivated", t("admin.notifications.parentReactivatedTitle"), (item) =>
			t("admin.notifications.parentReactivatedLine", { date: formatDate(item.reactivatedAt) }),
		),
		<BellSection
			key="ccExpiry"
			title={t("admin.notifications.ccExpiryTitle")}
			total={ccExpiry?.total}
			footer={
				ccExpiry &&
				ccExpiry.total > ccExpiry.items.length && (
					<Link
						to={`/admin/atletas?cc=${CC_ALERT_FILTER}`}
						onClick={onNavigate}
						className="block border-t border-border px-4 py-3 text-center text-xs font-medium text-primary hover:underline"
					>
						{t("admin.notifications.viewAll", { count: ccExpiry.total })}
					</Link>
				)
			}
		>
			{ccExpiry?.items.map((item) => (
				<DocumentRow
					key={item.athleteId}
					link={ALERT_LINKS.ccExpiry(item)}
					ccValidity={item.ccValidity}
					status={item.status}
					document={idDocumentLabel(item.idDocumentType)}
					onNavigate={onNavigate}
				>
					<RenewalRequest item={item} onRequested={onSettled} />
				</DocumentRow>
			))}
		</BellSection>,
		<BellSection
			key="guardianCcExpiry"
			title={t("admin.notifications.guardianCcExpiryTitle")}
			total={guardianCcExpiry?.total}
		>
			{guardianCcExpiry?.items.map((item) => (
				<DocumentRow
					key={item.parentId}
					link={ALERT_LINKS.guardianCcExpiry(item)}
					ccValidity={item.ccValidity}
					status={item.status}
					document={idDocumentLabel(item.idDocumentType)}
					onNavigate={onNavigate}
				/>
			))}
		</BellSection>,
		<BellSection
			key="teamCcExpiry"
			title={t("admin.notifications.teamCcExpiryTitle")}
			total={teamCcExpiry?.total}
		>
			{teamCcExpiry?.items.map((item) => (
				<DocumentRow
					key={item.coachId}
					link={ALERT_LINKS.teamCcExpiry(item)}
					tag={item.kind === "STAFF" ? t("admin.notifications.teamStaffTag") : undefined}
					ccValidity={item.ccValidity}
					status={item.status}
					onNavigate={onNavigate}
				/>
			))}
		</BellSection>,
	].filter((section) => section.props.total);

	if (sections.length > 0) return sections;
	return (
		<p className="px-4 py-6 text-center text-xs text-text-light">
			{t("admin.notifications.empty")}
		</p>
	);
}

/** One kind of alert: its title, how many there are, and a row for each. */
function BellSection({
	title,
	total,
	children,
	footer,
}: Readonly<{ title: string; total?: number; children: ReactNode; footer?: ReactNode }>) {
	return (
		<section>
			<div className="sticky top-0 flex items-center justify-between border-b border-border bg-surface px-4 py-3">
				<h3 className="text-sm font-semibold text-on-surface">{title}</h3>
				<span className="text-xs text-text-light">{total}</span>
			</div>
			<ul className="divide-y divide-border">{children}</ul>
			{footer}
		</section>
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

/** A person whose document expired or expires soon, opening their page. */
function DocumentRow({
	link,
	tag,
	ccValidity,
	status,
	document,
	onNavigate,
	children,
}: Readonly<{
	link: AlertLink;
	tag?: string;
	ccValidity: string;
	status: CcExpiryStatus;
	/** The document's name; a coach's is always the CC. */
	document?: string;
	onNavigate: () => void;
	children?: ReactNode;
}>) {
	const expired = status === "EXPIRED";
	return (
		<li className="px-4 py-3 space-y-1">
			<div className="flex items-center justify-between gap-2">
				<Link
					to={link.to}
					className="text-sm font-medium text-primary hover:underline"
					onClick={onNavigate}
				>
					{link.name}
					{tag && <span className="ml-2 text-xs font-normal text-text-light">{tag}</span>}
				</Link>
				{expired && <Badge variant="red">{t("admin.notifications.ccExpiredTag")}</Badge>}
			</div>
			<p className={`text-xs ${expired ? "text-status-danger-text" : "text-text-light"}`}>
				{expiryText(expired, formatDate(ccValidity), document)}
			</p>
			{children}
		</li>
	);
}

/** Asks the athlete's guardian for the new document, by email; says when it was last asked for. */
function RenewalRequest({
	item,
	onRequested,
}: Readonly<{ item: CcExpiryNotification; onRequested: () => Promise<void> }>) {
	const ccRequest = useCcRenewalRequest(onRequested);
	return (
		<>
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
		</>
	);
}
