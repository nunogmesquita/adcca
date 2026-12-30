import { Link } from "react-router";
import type { AlertSections } from "@/api/adminNotifications";
import { ICONS, Icon, Panel, type PanelStatus } from "@/components/ui";
import { Badge } from "@/components/ui/Badge";
import { ResolvableItems } from "@/features/admin/notifications/ResolvableItems";
import { t } from "@/i18n";
import type { AttentionGroup, AttentionKey } from "./dashboardData";

const GROUP_ICONS: Record<AttentionKey, string> = {
	noCoach: "person_off",
	ccExpiry: ICONS.idCard,
	teamCcExpiry: ICONS.idCard,
	guardianCcExpiry: ICONS.idCard,
	waitlist: "hourglass_top",
	cancelledToSettle: ICONS.invoices,
	campBillingGaps: ICONS.invoices,
	campRefunds: "currency_exchange",
	shopOrders: "shopping_bag",
	shopRefunds: "currency_exchange",
	duplicates: ICONS.duplicate,
	kitsAbovePrice: "checkroom",
	unplaced: "group_add",
	emailChangeRequests: "alternate_email",
	parentChanges: "edit_note",
	siblingClaims: ICONS.guardian,
	coachChildClaims: ICONS.coach,
	educatorChildClaims: "school",
	feriasSiblingClaims: ICONS.guardian,
	feriasEducatorClaims: "school",
	gamesMissingResult: "scoreboard",
	parentArchived: "inventory_2",
	parentReactivated: "unarchive",
};

/** Items shown when a group is opened; the rest are counted. */
const SHOWN = 5;

interface AttentionPanelProps {
	groups: AttentionGroup[];
	/** What the resolvable groups settle against. */
	notifications: AlertSections | null;
	/** Called after a row is settled, so the notifications reload. */
	onResolved: () => void;
	status: PanelStatus;
	onRetry: () => void;
}

/**
 * What is waiting on the admin, one row per kind with its count. A row opens to name the first
 * few cases, each linking to where it is fixed.
 */
export function AttentionPanel({
	groups,
	notifications,
	onResolved,
	status,
	onRetry,
}: Readonly<AttentionPanelProps>) {
	return (
		<Panel
			title={t("admin.dashboard.attention.title")}
			status={status}
			onRetry={onRetry}
			skeletonRows={4}
		>
			{groups.length === 0 ? (
				<p className="flex items-center gap-2 text-sm text-text-light">
					<Icon name="task_alt" className="text-status-success-text" />
					{t("admin.dashboard.attention.empty")}
				</p>
			) : (
				<ul className="-mx-2 divide-y divide-border">
					{groups.map((group) => (
						<li key={group.key}>
							<AttentionRow group={group} notifications={notifications} onResolved={onResolved} />
						</li>
					))}
				</ul>
			)}
		</Panel>
	);
}

function AttentionRow({
	group,
	notifications,
	onResolved,
}: Readonly<{
	group: AttentionGroup;
	notifications: AlertSections | null;
	onResolved: () => void;
}>) {
	const hidden = group.total - Math.min(group.items.length, SHOWN);
	return (
		<details className="group">
			<summary className="flex min-h-11 cursor-pointer list-none items-center gap-3 rounded-lg px-2 py-2 text-sm text-on-surface hover:bg-bg-light [&::-webkit-details-marker]:hidden">
				<Icon name={GROUP_ICONS[group.key]} className="text-text-light" />
				<span className="flex-1">{t(`admin.dashboard.attention.${group.key}`)}</span>
				<Badge variant="amber">{group.total}</Badge>
				<Icon
					name="expand_more"
					className="text-text-light transition-transform group-open:rotate-180"
				/>
			</summary>
			<div className="pb-3 pl-10 pr-2 text-sm">
				{group.resolvable && notifications ? (
					<ul className="-ml-10 -mr-2 divide-y divide-border border-t border-border">
						<ResolvableItems
							kind={group.resolvable}
							notifications={notifications}
							onSettled={onResolved}
						/>
					</ul>
				) : (
					<ul className="space-y-1.5">
						{group.items.slice(0, SHOWN).map((item) => (
							<li key={item.id} className="flex flex-wrap items-baseline gap-x-2">
								<Link to={item.to} className="font-medium text-primary hover:underline">
									{item.name}
								</Link>
								{item.detail && <span className="text-xs text-text-light">{item.detail}</span>}
							</li>
						))}
					</ul>
				)}
				{!group.resolvable && hidden > 0 && !group.seeAllTo && (
					<p className="mt-1.5 text-xs text-text-light">
						{t("admin.dashboard.attention.more", { count: String(hidden) })}
					</p>
				)}
				{group.seeAllTo && (
					<Link
						to={group.seeAllTo}
						className="mt-2 inline-block text-xs font-medium text-primary hover:underline"
					>
						{t("admin.dashboard.attention.seeAll")}
					</Link>
				)}
			</div>
		</details>
	);
}
