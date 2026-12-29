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
import { wholeMoney } from "@/utils/money";
import { ChartCard } from "./ChartCard";
import { tooltipRow, tooltipStyle } from "./chartTooltip";

export interface LineChartDataPoint {
	label: string;
	value: number;
}

interface LineChartCardProps {
	title: string;
	data: LineChartDataPoint[];
	color?: string;
}

export function LineChartCard({ title, data, color = "#4F4677" }: Readonly<LineChartCardProps>) {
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
							tickFormatter={(v) => `${v}€`}
						/>
						<Tooltip {...tooltipRow(wholeMoney, false)} contentStyle={tooltipStyle(ct)} />
						{/* Straight segments: the points are monthly totals or single measurements, and a curve
						    would invent values between them (overshooting past a peak). */}
						<Line
							type="linear"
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
