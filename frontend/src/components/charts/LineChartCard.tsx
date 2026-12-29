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
import { euroAxes } from "./chartAxes";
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
	const axes = euroAxes(ct);

	return (
		<ChartCard title={title} isEmpty={data.length === 0}>
			<div className="h-52">
				<ResponsiveContainer width="100%" height="100%">
					<LineChart data={data} margin={axes.margin}>
						<CartesianGrid {...axes.grid} />
						<XAxis {...axes.x} />
						<YAxis {...axes.y} />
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
