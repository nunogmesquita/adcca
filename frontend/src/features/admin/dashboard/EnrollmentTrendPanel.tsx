import { ChartLine, XYChart } from "@/components/charts";
import { EmptyState, Panel, type PanelStatus } from "@/components/ui";
import { t } from "@/i18n";
import { formatDayMonth } from "@/utils/dateUtils";
import type { TrendPoint } from "./dashboardData";

interface EnrollmentTrendPanelProps {
	trend: TrendPoint[];
	status: PanelStatus;
	onRetry: () => void;
	className?: string;
}

/** Running total of the season's enrollments, week by week. */
export function EnrollmentTrendPanel({
	trend,
	status,
	onRetry,
	className,
}: Readonly<EnrollmentTrendPanelProps>) {
	const total = trend.at(-1)?.total ?? 0;
	const days = trend.map(({ week }) => formatDayMonth(week, "short"));
	const series = {
		name: t("admin.dashboard.trend.title"),
		color: "var(--color-primary)",
		values: trend.map((point) => point.total),
	};
	return (
		<Panel
			title={t("admin.dashboard.trend.title")}
			status={status}
			onRetry={onRetry}
			skeletonRows={5}
			className={className}
		>
			{trend.length === 0 ? (
				<EmptyState variant="section" message={t("admin.dashboard.trend.empty")} />
			) : (
				<>
					<p className="font-display text-4xl font-extrabold leading-none text-on-surface">
						{t("admin.dashboard.trend.total", { count: String(total) })}
					</p>
					{/* Grows to the height of the card beside it. */}
					<XYChart
						label={series.name}
						labels={days}
						series={[series]}
						format={String}
						titleOf={(index) => t("admin.dashboard.trend.week", { date: days[index] ?? "" })}
						whole
						room={{ top: 4, right: 4, left: 36 }}
						labelGap={24}
						className="mt-3 min-h-44 flex-1"
					>
						{(plot, active) => (
							<ChartLine plot={plot} series={series} active={active} smooth shaded />
						)}
					</XYChart>
				</>
			)}
		</Panel>
	);
}
