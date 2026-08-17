import {
	CartesianGrid,
	Line,
	LineChart,
	ResponsiveContainer,
	Tooltip,
	XAxis,
	YAxis,
} from "recharts";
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
}

export function LineChartCard({
	title,
	data,
	color = "#4F4677",
	formatValue = (v) => `${v.toFixed(0)} €`,
}: Readonly<LineChartCardProps>) {
	return (
		<ChartCard title={title} isEmpty={data.length === 0}>
			<div className="h-52">
				<ResponsiveContainer width="100%" height="100%">
					<LineChart data={data} margin={{ top: 5, right: 20, left: 10, bottom: 5 }}>
						<CartesianGrid strokeDasharray="3 3" stroke="#e5e7eb" />
						<XAxis
							dataKey="label"
							tick={{ fontSize: 11 }}
							tickLine={false}
							axisLine={{ stroke: "#e5e7eb" }}
						/>
						<YAxis
							tick={{ fontSize: 11 }}
							tickLine={false}
							axisLine={false}
							tickFormatter={(v) => `${v}€`}
						/>
						<Tooltip
							formatter={(value) => [formatValue(Number(value)), ""]}
							contentStyle={{ fontSize: 12, borderRadius: 8 }}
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
