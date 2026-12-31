import { wholeMoney } from "@/utils/money";
import { ChartCard } from "./ChartCard";
import { ChartLine } from "./ChartLine";
import { EURO_LAYOUT } from "./euroLayout";
import { XYChart } from "./XYChart";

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
	const series = { name: title, color, values: data.map((point) => point.value) };
	return (
		<ChartCard title={title} isEmpty={data.length === 0}>
			<XYChart
				{...EURO_LAYOUT}
				label={title}
				labels={data.map((point) => point.label)}
				series={[series]}
				format={wholeMoney}
			>
				{/* Straight segments: the points are monthly totals or single measurements, and a curve
				    would invent values between them. */}
				{(plot, active) => <ChartLine plot={plot} series={series} active={active} dots="hollow" />}
			</XYChart>
		</ChartCard>
	);
}
