import { Link } from "react-router";
import { EmptyState, Panel, type PanelStatus } from "@/components/ui";
import { t } from "@/i18n";
import type { Session } from "./dashboardData";

interface TodayPanelProps {
	sessions: Session[];
	status: PanelStatus;
	onRetry: () => void;
}

/** The day's sessions as a timeline, flagging any that nobody will coach. */
export function TodayPanel({ sessions, status, onRetry }: Readonly<TodayPanelProps>) {
	return (
		<Panel
			title={t("admin.dashboard.today.title")}
			action={{ label: t("admin.dashboard.today.action"), to: "/admin/horarios" }}
			status={status}
			onRetry={onRetry}
			skeletonRows={4}
		>
			{sessions.length === 0 ? (
				<EmptyState variant="section" message={t("admin.dashboard.today.empty")} />
			) : (
				<ol className="-mx-2 divide-y divide-border">
					{sessions.map((s) => (
						<li key={`${s.activityId}-${s.startTime}`}>
							<Link
								to={`/admin/atividades/${s.activityId}`}
								className="flex items-start gap-3 rounded-lg px-2 py-2.5 hover:bg-bg-light"
							>
								<time className="w-12 shrink-0 font-display text-lg font-bold leading-6 tabular-nums text-on-surface">
									{s.startTime}
								</time>
								<span className="min-w-0 flex-1">
									<span className="block truncate text-sm font-medium text-on-surface">
										{s.sport} · {s.level}
									</span>
									<span className="block truncate text-xs text-text-light">
										{s.location}
										{s.coach && `, ${s.coach}`}
									</span>
								</span>
								{!s.coach && (
									<span className="shrink-0 rounded-full bg-status-warning-bg px-2 py-0.5 text-xs font-semibold text-status-warning-text">
										{t("admin.dashboard.today.noCoach")}
									</span>
								)}
							</Link>
						</li>
					))}
				</ol>
			)}
		</Panel>
	);
}
