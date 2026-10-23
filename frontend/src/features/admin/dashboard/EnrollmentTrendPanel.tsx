import { useId } from "react";
import { Area, AreaChart, ResponsiveContainer, Tooltip, XAxis, YAxis } from "recharts";
import { Panel, type PanelStatus } from "@/components/ui";
import { useChartTheme } from "@/hooks/useChartTheme";
import { t } from "@/i18n";
import { parseLocalDate } from "@/utils/dateUtils";
import type { TrendPoint } from "./dashboardData";

interface EnrollmentTrendPanelProps {
	trend: TrendPoint[];
	status: PanelStatus;
	onRetry: () => void;
	className?: string;
}

const shortDay = (iso: string) =>
	parseLocalDate(iso).toLocaleDateString("pt-PT", { day: "numeric", month: "short" });

/** Running total of the season's enrollments, week by week. */
export function EnrollmentTrendPanel({
	trend,
	status,
	onRetry,
	className,
}: Readonly<EnrollmentTrendPanelProps>) {
	const ct = useChartTheme();
	// useId's punctuation isn't valid inside url(#…).
	const gradientId = `trend-${useId().replace(/[^a-zA-Z0-9]/g, "")}`;
	const total = trend.at(-1)?.total ?? 0;
	return (
		<Panel
			title={t("admin.dashboard.trend.title")}
			status={status}
			onRetry={onRetry}
			skeletonRows={5}
			className={className}
		>
			{trend.length === 0 ? (
				<p className="text-sm text-text-light">{t("admin.dashboard.trend.empty")}</p>
			) : (
				<>
					<p className="font-display text-4xl font-extrabold leading-none text-on-surface">
						{t("admin.dashboard.trend.total", { count: String(total) })}
					</p>
					{/* Grows to the height of the card beside it. */}
					<div className="mt-3 min-h-44 flex-1" aria-hidden="true">
						<ResponsiveContainer width="100%" height="100%">
							<AreaChart data={trend} margin={{ top: 4, right: 4, left: -24, bottom: 0 }}>
								<defs>
									<linearGradient id={gradientId} x1="0" y1="0" x2="0" y2="1">
										<stop offset="0%" stopColor="var(--color-primary)" stopOpacity={0.25} />
										<stop offset="100%" stopColor="var(--color-primary)" stopOpacity={0} />
									</linearGradient>
								</defs>
								<XAxis
									dataKey="week"
									tickFormatter={shortDay}
									tick={{ fontSize: 11, fill: ct.tickFill }}
									tickLine={false}
									axisLine={{ stroke: ct.axisLineStroke }}
									minTickGap={24}
								/>
								<YAxis
									allowDecimals={false}
									tick={{ fontSize: 11, fill: ct.tickFill }}
									tickLine={false}
									axisLine={false}
								/>
								<Tooltip
									labelFormatter={(week) =>
										t("admin.dashboard.trend.week", { date: shortDay(String(week)) })
									}
									formatter={(value) => [String(value), ""]}
									separator=""
									contentStyle={{
										fontSize: 12,
										borderRadius: 8,
										background: ct.tooltipBg,
										borderColor: ct.tooltipBorder,
										color: ct.tooltipText,
									}}
								/>
								<Area
									type="monotone"
									dataKey="total"
									stroke="var(--color-primary)"
									strokeWidth={2}
									fill={`url(#${gradientId})`}
								/>
							</AreaChart>
						</ResponsiveContainer>
					</div>
				</>
			)}
		</Panel>
	);
}
