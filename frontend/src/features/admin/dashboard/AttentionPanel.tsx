import { Link } from "react-router";
import { Panel, type PanelStatus } from "@/components/ui";
import { t } from "@/i18n";
import type { AttentionGroup, AttentionKey } from "./dashboardData";

const ICONS: Record<AttentionKey, string> = {
	noCoach: "person_off",
	ccExpiry: "badge",
	teamCcExpiry: "badge",
	waitlist: "hourglass_top",
	cancelledToSettle: "receipt_long",
	duplicates: "content_copy",
	coachChildClaims: "family_restroom",
	kitsAbovePrice: "checkroom",
	unplaced: "group_add",
};

/** Items shown when a group is opened; the rest are counted. */
const SHOWN = 5;

interface AttentionPanelProps {
	groups: AttentionGroup[];
	status: PanelStatus;
	onRetry: () => void;
}

/**
 * What is waiting on the admin, one row per kind with its count. A row opens to name the first
 * few cases, each linking to where it is fixed.
 */
export function AttentionPanel({ groups, status, onRetry }: Readonly<AttentionPanelProps>) {
	return (
		<Panel
			title={t("admin.dashboard.attention.title")}
			status={status}
			onRetry={onRetry}
			skeletonRows={4}
		>
			{groups.length === 0 ? (
				<p className="flex items-center gap-2 text-sm text-text-light">
					<span
						className="material-symbols-outlined text-[20px] text-status-success-text"
						aria-hidden="true"
					>
						task_alt
					</span>
					{t("admin.dashboard.attention.empty")}
				</p>
			) : (
				<ul className="-mx-2 divide-y divide-border">
					{groups.map((group) => (
						<li key={group.key}>
							<AttentionRow group={group} />
						</li>
					))}
				</ul>
			)}
		</Panel>
	);
}

function AttentionRow({ group }: Readonly<{ group: AttentionGroup }>) {
	const hidden = group.total - Math.min(group.items.length, SHOWN);
	return (
		<details className="group">
			<summary className="flex min-h-11 cursor-pointer list-none items-center gap-3 rounded-lg px-2 py-2 text-sm text-on-surface hover:bg-bg-light [&::-webkit-details-marker]:hidden">
				<span className="material-symbols-outlined text-[20px] text-text-light" aria-hidden="true">
					{ICONS[group.key]}
				</span>
				<span className="flex-1">{t(`admin.dashboard.attention.${group.key}`)}</span>
				<span className="rounded-full bg-status-warning-bg px-2 py-0.5 text-xs font-semibold text-status-warning-text">
					{group.total}
				</span>
				<span
					className="material-symbols-outlined text-[20px] text-text-light transition-transform group-open:rotate-180"
					aria-hidden="true"
				>
					expand_more
				</span>
			</summary>
			<div className="pb-3 pl-10 pr-2 text-sm">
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
				{hidden > 0 && !group.seeAllTo && (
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
				{group.inBell && (
					<p className="mt-2 text-xs text-text-light">{t("admin.dashboard.attention.inBell")}</p>
				)}
			</div>
		</details>
	);
}
