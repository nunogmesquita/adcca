import type { PhysicalReport } from "@/api/coachPhysical";
import { BarChartCard, LineChartCard } from "@/components/charts";
import { t } from "@/i18n";
import {
	effortSeries,
	formatNumber,
	hooperSeries,
	metricData,
	weeklyLoadData,
} from "../physical/physical";

interface ReportChartsProps {
	readonly report: Pick<PhysicalReport, "load" | "sessions" | "metrics">;
}

const plain = (value: number) => formatNumber(value, 1);

/** The weekly load, how hard sessions felt, the wellness check-in, and each test over time. */
export function ReportCharts({ report }: ReportChartsProps) {
	const effort = effortSeries(report.sessions);
	const hooper = hooperSeries(report.sessions);
	const weeks = weeklyLoadData(report.load?.weeks ?? []);
	// Eight empty weeks say nothing; show the empty message instead.
	const weekly = weeks.some((w) => (w.values.load ?? 0) > 0) ? weeks : [];
	return (
		<div className="space-y-4">
			<div className="grid grid-cols-1 gap-4 lg:grid-cols-2">
				<BarChartCard
					title={t("coach.physical.report.charts.weekly")}
					data={weekly}
					colors={{ load: "#b30909" }}
					legend={false}
					formatValue={(v) => `${formatNumber(v, 0)} ${t("coach.physical.report.unit")}`}
					formatTick={(v) => String(v)}
				/>
				<LineChartCard
					title={t("coach.physical.report.charts.effort")}
					data={effort}
					formatValue={plain}
					formatTick={(v) => String(v)}
				/>
			</div>
			{hooper.length > 0 && (
				<LineChartCard
					title={t("coach.physical.report.charts.hooper")}
					data={hooper}
					formatValue={plain}
					formatTick={(v) => String(v)}
				/>
			)}
			{report.metrics.length > 0 && (
				<section aria-label={t("coach.physical.report.metrics")} className="space-y-3">
					<h3 className="text-base font-semibold text-on-surface">
						{t("coach.physical.report.metrics")}
					</h3>
					<div className="grid grid-cols-1 gap-4 lg:grid-cols-2">
						{report.metrics.map((series) => (
							<LineChartCard
								key={series.metricId}
								title={series.unit ? `${series.name} (${series.unit})` : series.name}
								data={metricData(series)}
								formatValue={plain}
								formatTick={(v) => String(v)}
							/>
						))}
					</div>
				</section>
			)}
		</div>
	);
}
