import {
	CartesianGrid,
	Legend,
	Line,
	LineChart,
	ResponsiveContainer,
	Tooltip,
	XAxis,
	YAxis,
} from "recharts";
import type { FitnessPoint } from "@/api/coachPhysical";
import { tooltipRow, tooltipStyle } from "@/components/charts/chartTooltip";
import { useChartTheme } from "@/hooks/useChartTheme";
import { t } from "@/i18n";
import { formatDate } from "@/utils/dateUtils";
import { formatNumber, shortDate } from "../physical/physical";

interface PlayerTrendChartProps {
	readonly title: string;
	/** The unit and which way is better, in a line. */
	readonly note: string;
	readonly player: string;
	readonly points: readonly FitnessPoint[];
	/** The team's average on every session's day. */
	readonly averages: readonly FitnessPoint[];
}

/** One player's results over the season against the team's average. */
export function PlayerTrendChart({ title, note, player, points, averages }: PlayerTrendChartProps) {
	const ct = useChartTheme();
	const own = new Map(points.map((p) => [p.date, p.value]));
	const data = averages.map((average) => ({
		label: shortDate(average.date),
		player: own.get(average.date) ?? null,
		team: average.value,
	}));
	const spoken = averages
		.map(({ date, value }) => {
			const result = own.get(date);
			return t("coach.physical.fitness.chartPoint", {
				date: formatDate(date),
				player: result == null ? "—" : formatNumber(result),
				team: formatNumber(value),
			});
		})
		.join("; ");
	return (
		<figure className="rounded-lg border border-border bg-surface p-4">
			<figcaption>
				<h4 className="font-semibold text-on-surface">{title}</h4>
				<p className="text-sm text-text-light">{note}</p>
			</figcaption>
			<p className="sr-only">{spoken}</p>
			<div aria-hidden="true" className="mt-3 h-64">
				<ResponsiveContainer width="100%" height="100%">
					<LineChart data={data} margin={{ top: 8, right: 16, left: 0, bottom: 4 }}>
						<CartesianGrid vertical={false} stroke={ct.gridStroke} />
						<XAxis
							dataKey="label"
							padding={{ left: 16, right: 16 }}
							tick={{ fontSize: 12, fill: ct.tickFill }}
							tickLine={false}
							axisLine={{ stroke: ct.axisLineStroke }}
						/>
						<YAxis
							domain={["auto", "auto"]}
							tick={{ fontSize: 12, fill: ct.tickFill }}
							tickLine={false}
							axisLine={false}
							tickFormatter={(value) => formatNumber(Number(value))}
						/>
						<Tooltip {...tooltipRow(formatNumber, true)} contentStyle={tooltipStyle(ct)} />
						<Legend wrapperStyle={{ fontSize: 13 }} />
						<Line
							type="linear"
							isAnimationActive={false}
							name={t("coach.physical.fitness.team")}
							dataKey="team"
							stroke={ct.tickFill}
							strokeWidth={2}
							strokeDasharray="6 5"
							dot={false}
						/>
						{/* A session the player missed leaves the line whole: it joins the results they do have. */}
						<Line
							type="linear"
							isAnimationActive={false}
							name={player}
							dataKey="player"
							stroke="var(--color-primary)"
							strokeWidth={3}
							dot={{ r: 4, fill: "var(--color-primary)" }}
							activeDot={{ r: 6 }}
							connectNulls
						/>
					</LineChart>
				</ResponsiveContainer>
			</div>
		</figure>
	);
}
