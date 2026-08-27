import {
	Pie,
	PieChart,
	type PieSectorShapeProps,
	ResponsiveContainer,
	Sector,
	Tooltip,
} from "recharts";
import { useChartTheme } from "@/hooks/useChartTheme";
import { ChartCard } from "./ChartCard";

export interface PieChartDataPoint {
	name: string;
	value: number;
}

interface PieChartCardProps {
	title: string;
	data: PieChartDataPoint[];
	colors?: string[];
}

function PieSlice({ colors, ...props }: PieSectorShapeProps & { colors: string[] }) {
	return <Sector {...props} fill={colors[(props.index ?? 0) % colors.length]} />;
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
	const ct = useChartTheme();

	return (
		<ChartCard title={title} isEmpty={data.length === 0}>
			<div className="flex items-center gap-4">
				<div className="h-44 w-44 flex-shrink-0">
					<ResponsiveContainer width="100%" height="100%">
						<PieChart>
							<Pie
								data={data}
								cx="50%"
								cy="50%"
								innerRadius={40}
								outerRadius={70}
								dataKey="value"
								strokeWidth={1}
								shape={(props: PieSectorShapeProps) => <PieSlice {...props} colors={colors} />}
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
						</PieChart>
					</ResponsiveContainer>
				</div>
				<div className="flex flex-col gap-1.5 overflow-hidden">
					{data.map((item, index) => (
						<div key={item.name} className="flex items-center gap-2">
							<span
								className="h-2.5 w-2.5 flex-shrink-0 rounded-full"
								style={{ backgroundColor: colors[index % colors.length] }}
							/>
							<span className="truncate text-xs text-on-surface-variant">{item.name}</span>
							<span className="ml-auto text-xs font-medium text-on-surface whitespace-nowrap">
								{total > 0 ? `${Math.round((item.value / total) * 100)}%` : "0%"}
							</span>
						</div>
					))}
				</div>
			</div>
		</ChartCard>
	);
}
