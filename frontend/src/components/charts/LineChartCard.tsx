import {
	CartesianGrid,
	Line,
	LineChart,
	ResponsiveContainer,
	Tooltip,
	XAxis,
	YAxis,
} from "recharts";
import { useChartTheme } from "@/hooks/useChartTheme";
import { ChartCard } from "./ChartCard";

export interface LineChartDataPoint {
	label: string;
	value: number;
}

interface LineChartCardProps {
	title: string;
	data: LineChartDataPoint[];
	color?: string;
	formatValue?: (value: number) => string;
	/** How an axis tick reads; euros unless told otherwise. */
	formatTick?: (value: number) => string;
}

export function LineChartCard({
	title,
	data,
	color = "#4F4677",
	formatValue = (v) => `${v.toFixed(0)} €`,
	formatTick = (v) => `${v}€`,
}: Readonly<LineChartCardProps>) {
	const ct = useChartTheme();

	return (
		<ChartCard title={title} isEmpty={data.length === 0}>
			<div className="h-52">
				<ResponsiveContainer width="100%" height="100%">
					<LineChart data={data} margin={{ top: 5, right: 20, left: 10, bottom: 5 }}>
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
							tickFormatter={(v) => formatTick(Number(v))}
						/>
						<Tooltip
							formatter={(value) => [formatValue(Number(value)), ""]}
							contentStyle={{
								fontSize: 12,
								borderRadius: 8,
								background: ct.tooltipBg,
								borderColor: ct.tooltipBorder,
								color: ct.tooltipText,
							}}
						/>
						<Line
							type="monotone"
							dataKey="value"
							stroke={color}
							strokeWidth={2}
							dot={{ r: 3 }}
							activeDot={{ r: 5 }}
						/>
					</LineChart>
				</ResponsiveContainer>
			</div>
		</ChartCard>
	);
}
