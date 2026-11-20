import { Link } from "react-router";
import type { AdminNotifications } from "@/api/adminNotifications";
import { Icon, Panel, type PanelStatus } from "@/components/ui";
import { ResolvableItems } from "@/features/admin/notifications/ResolvableItems";
import { t } from "@/i18n";
import type { AttentionGroup, AttentionKey } from "./dashboardData";

const ICONS: Record<AttentionKey, string> = {
	noCoach: "person_off",
	ccExpiry: "badge",
	teamCcExpiry: "badge",
	guardianCcExpiry: "badge",
	waitlist: "hourglass_top",
	cancelledToSettle: "receipt_long",
	duplicates: "content_copy",
	kitsAbovePrice: "checkroom",
	unplaced: "group_add",
	emailChangeRequests: "alternate_email",
	parentChanges: "edit_note",
	siblingClaims: "family_restroom",
	coachChildClaims: "sports",
	gamesMissingResult: "scoreboard",
	parentArchived: "inventory_2",
};

/** Items shown when a group is opened; the rest are counted. */
const SHOWN = 5;

interface AttentionPanelProps {
	groups: AttentionGroup[];
	/** What the resolvable groups settle against. */
	notifications: AdminNotifications | null;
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
	notifications: AdminNotifications | null;
	onResolved: () => void;
}>) {
	const hidden = group.total - Math.min(group.items.length, SHOWN);
	return (
		<details className="group">
			<summary className="flex min-h-11 cursor-pointer list-none items-center gap-3 rounded-lg px-2 py-2 text-sm text-on-surface hover:bg-bg-light [&::-webkit-details-marker]:hidden">
				<Icon name={ICONS[group.key]} className="text-text-light" />
				<span className="flex-1">{t(`admin.dashboard.attention.${group.key}`)}</span>
				<span className="rounded-full bg-status-warning-bg px-2 py-0.5 text-xs font-semibold text-status-warning-text">
					{group.total}
				</span>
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
								{item.to ? (
									<Link to={item.to} className="font-medium text-primary hover:underline">
										{item.label}
									</Link>
								) : (
									<span className="font-medium text-on-surface">{item.label}</span>
								)}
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
