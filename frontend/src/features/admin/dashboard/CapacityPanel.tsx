import { Link } from "react-router";
import { EmptyState, Meter, Panel, type PanelStatus } from "@/components/ui";
import { t } from "@/i18n";
import type { CapacityRow } from "./dashboardData";

interface CapacityPanelProps {
	rows: CapacityRow[];
	status: PanelStatus;
	onRetry: () => void;
}

/** The fullest activities, with places taken and anyone waiting. */
export function CapacityPanel({ rows, status, onRetry }: Readonly<CapacityPanelProps>) {
	return (
		<Panel
			title={t("admin.dashboard.capacity.title")}
			action={{ label: t("admin.dashboard.capacity.action"), to: "/admin/atividades" }}
			status={status}
			onRetry={onRetry}
			skeletonRows={4}
		>
			{rows.length === 0 ? (
				<EmptyState variant="section" message={t("admin.dashboard.capacity.empty")} />
			) : (
				<ul className="space-y-3">
					{rows.map((row) => (
						<li key={row.activityId}>
							<Link to={`/admin/atividades/${row.activityId}`} className="group block">
								<span className="flex items-baseline justify-between gap-3 text-sm">
									<span className="truncate text-on-surface group-hover:text-primary">
										{row.label}
									</span>
									<span className="shrink-0 tabular-nums text-text-light">
										{t("admin.dashboard.capacity.places", {
											enrolled: String(row.enrolled),
											max: String(row.max),
										})}
									</span>
								</span>
								<Meter
									value={row.fill}
									tone={row.fill >= 1 ? "primary" : "warning"}
									label={t("admin.dashboard.capacity.fillLabel", { activity: row.label })}
									className="mt-1.5"
								/>
								{row.waitlisted > 0 && (
									<span className="mt-1 block text-xs text-status-warning-text">
										{t("admin.dashboard.capacity.waitlisted", { count: String(row.waitlisted) })}
									</span>
								)}
							</Link>
						</li>
					))}
				</ul>
			)}
		</Panel>
	);
}
