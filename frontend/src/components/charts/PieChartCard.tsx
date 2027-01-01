import { money } from "@/utils/money";
import { ChartCard } from "./ChartCard";
import { DonutChart } from "./DonutChart";

export interface PieChartDataPoint {
	name: string;
	value: number;
}

interface PieChartCardProps {
	title: string;
	data: PieChartDataPoint[];
	colors?: string[];
}

const DEFAULT_COLORS = [
	"#4F4677",
	"#6B8E9B",
	"#E8A87C",
	"#85B09A",
	"#C38D9E",
	"#7B9EA8",
	"#D4A373",
	"#A3B18A",
];

export function PieChartCard({
	title,
	data,
	colors = DEFAULT_COLORS,
}: Readonly<PieChartCardProps>) {
	const total = data.reduce((acc, d) => acc + d.value, 0);
	const slices = data.map((d, index) => ({ ...d, color: colors[index % colors.length] ?? "" }));

	return (
		<ChartCard title={title} isEmpty={data.length === 0}>
			<div className="flex items-center gap-4">
				<DonutChart label={title} slices={slices} format={money} />
				<div className="flex flex-col gap-1.5 overflow-hidden">
					{slices.map(({ name, value, color }) => (
						<div key={name} className="flex items-center gap-2">
							<span
								className="h-2.5 w-2.5 flex-shrink-0 rounded-full"
								style={{ backgroundColor: color }}
							/>
							<span className="truncate text-xs text-on-surface-variant">{name}</span>
							<span className="ml-auto text-xs font-medium text-on-surface whitespace-nowrap">
								{total > 0 ? `${Math.round((value / total) * 100)}%` : "0%"}
							</span>
						</div>
					))}
				</div>
			</div>
		</ChartCard>
	);
}
