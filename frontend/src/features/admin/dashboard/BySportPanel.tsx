import { Meter, Panel, type PanelStatus } from "@/components/ui";
import { t } from "@/i18n";

interface BySportPanelProps {
	sports: { sport: string; count: number }[];
	status: PanelStatus;
	onRetry: () => void;
}

/** The season's enrollments split by sport, largest first. */
export function BySportPanel({ sports, status, onRetry }: Readonly<BySportPanelProps>) {
	const top = sports[0]?.count ?? 0;
	return (
		<Panel
			title={t("admin.dashboard.bySport.title")}
			action={{ label: t("admin.dashboard.attention.seeAll"), to: "/admin/inscricoes" }}
			status={status}
			onRetry={onRetry}
			skeletonRows={5}
		>
			<ul className="space-y-3">
				{sports.map(({ sport, count }) => (
					<li key={sport}>
						<span className="flex items-baseline justify-between gap-3 text-sm">
							<span className="truncate text-on-surface">{sport}</span>
							<span className="shrink-0 tabular-nums font-semibold text-on-surface">{count}</span>
						</span>
						{/* Scaled to the largest sport, so the bars compare sports with each other. */}
						<Meter
							value={top > 0 ? count / top : 0}
							tone="primary"
							label={t("admin.dashboard.bySport.shareLabel", { sport })}
							className="mt-1.5"
						/>
					</li>
				))}
			</ul>
		</Panel>
	);
}
