import type { FitnessPoint } from "@/api/coachPhysical";
import { ChartLine, XYChart } from "@/components/charts";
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
	const mine = {
		name: player,
		color: "var(--color-primary)",
		values: averages.map(({ date }) => own.get(date) ?? null),
	};
	const team = {
		name: t("coach.physical.fitness.team"),
		color: ct.tickFill,
		values: averages.map(({ value }) => value),
	};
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
			<XYChart
				label={title}
				labels={averages.map(({ date }) => shortDate(date))}
				series={[mine, team]}
				format={formatNumber}
				formatTick={formatNumber}
				zoomed
				room={{ top: 8, right: 16, left: 60 }}
				fontSize={12}
				grid="across"
				inset={16}
				legend={{ marks: "lines", fontSize: 13 }}
				className="mt-3 h-64 pb-1"
			>
				{(plot, active) => (
					<>
						<ChartLine plot={plot} series={team} active={active} dashed />
						{/* A session the player missed leaves the line whole: it joins the results they do have. */}
						<ChartLine plot={plot} series={mine} active={active} width={3} dots="filled" />
					</>
				)}
			</XYChart>
		</figure>
	);
}
