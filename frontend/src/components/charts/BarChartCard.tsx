import {
	Bar,
	BarChart,
	CartesianGrid,
	Legend,
	ResponsiveContainer,
	Tooltip,
	XAxis,
	YAxis,
} from "recharts";
import { useChartTheme } from "@/hooks/useChartTheme";
import { money } from "@/utils/money";
import { ChartCard } from "./ChartCard";
import { euroAxes } from "./chartAxes";
import { tooltipRow, tooltipStyle } from "./chartTooltip";

export interface BarChartDataPoint {
	label: string;
	values: Record<string, number>;
}

interface BarChartCardProps {
	title: string;
	data: BarChartDataPoint[];
	colors: Record<string, string>;
}

export function BarChartCard({ title, data, colors }: Readonly<BarChartCardProps>) {
	const keys = Object.keys(colors);
	const ct = useChartTheme();
	const axes = euroAxes(ct);

	// Flatten for recharts: { label, key1: val1, key2: val2 }
	const chartData = data.map((d) => ({
		label: d.label,
		...d.values,
	}));

	return (
		<ChartCard title={title} isEmpty={data.length === 0}>
			<div className="h-52">
				<ResponsiveContainer width="100%" height="100%">
					<BarChart data={chartData} margin={axes.margin}>
						<CartesianGrid {...axes.grid} />
						<XAxis {...axes.x} />
						<YAxis {...axes.y} />
						<Tooltip {...tooltipRow(money, keys.length > 1)} contentStyle={tooltipStyle(ct)} />
						<Legend wrapperStyle={{ fontSize: 11, color: ct.tickFill }} />
						{keys.map((key) => (
							<Bar key={key} dataKey={key} fill={colors[key]} radius={[3, 3, 0, 0]} />
						))}
					</BarChart>
				</ResponsiveContainer>
			</div>
		</ChartCard>
	);
}
