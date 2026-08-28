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
import { ChartCard } from "./ChartCard";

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

	// Flatten for recharts: { label, key1: val1, key2: val2 }
	const chartData = data.map((d) => ({
		label: d.label,
		...d.values,
	}));

	return (
		<ChartCard title={title} isEmpty={data.length === 0}>
			<div className="h-52">
				<ResponsiveContainer width="100%" height="100%">
					<BarChart data={chartData} margin={{ top: 5, right: 20, left: 10, bottom: 5 }}>
						<CartesianGrid strokeDasharray="3 3" stroke={ct.gridStroke} />
						<XAxis
							dataKey="label"
							tick={{ fontSize: 11, fill: ct.tickFill }}
							tickLine={false}
							axisLine={{ stroke: ct.axisLineStroke }}
						/>
						<YAxis
							tick={{ fontSize: 11, fill: ct.tickFill }}
							tickLine={false}
							axisLine={false}
							tickFormatter={(v) => `${v}€`}
						/>
						<Tooltip
							formatter={(value) => [`${Number(value).toFixed(2)} €`, ""]}
							contentStyle={{
								fontSize: 12,
								borderRadius: 8,
								background: ct.tooltipBg,
								borderColor: ct.tooltipBorder,
								color: ct.tooltipText,
							}}
						/>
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
