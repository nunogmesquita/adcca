import { money } from "@/utils/money";
import { ChartBars } from "./ChartBars";
import { ChartCard } from "./ChartCard";
import { EURO_LAYOUT } from "./euroLayout";
import { XYChart } from "./XYChart";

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
	const series = Object.entries(colors).map(([name, color]) => ({
		name,
		color,
		values: data.map((point) => point.values[name] ?? null),
	}));
	return (
		<ChartCard title={title} isEmpty={data.length === 0}>
			<XYChart
				{...EURO_LAYOUT}
				label={title}
				labels={data.map((point) => point.label)}
				series={series}
				format={money}
				columns
				legend={{ marks: "bars", fontSize: 11 }}
			>
				{(plot) => <ChartBars plot={plot} series={series} />}
			</XYChart>
		</ChartCard>
	);
}
