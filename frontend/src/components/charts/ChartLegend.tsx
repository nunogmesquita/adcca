import type { ChartSeries } from "./plot";

interface ChartLegendProps {
	series: readonly ChartSeries[];
	/** Each sample looks like what the chart draws. */
	marks: "bars" | "lines";
	fontSize: number;
}

/** Which colour is which, under a chart with more than one set of values. */
export function ChartLegend({ series, marks, fontSize }: Readonly<ChartLegendProps>) {
	return (
		<ul className="flex flex-wrap justify-center gap-x-2.5" style={{ fontSize }}>
			{series.map(({ name, color }) => (
				<li key={name} className="flex items-center gap-1" style={{ color }}>
					<svg aria-hidden="true" viewBox="0 0 32 32" className="size-3.5 shrink-0">
						{marks === "bars" ? (
							<rect y={4} width={32} height={24} fill={color} />
						) : (
							<g fill="none" stroke={color} strokeWidth={4}>
								<path d="M0,16H10.7M21.3,16H32" />
								<circle cx={16} cy={16} r={5.3} />
							</g>
						)}
					</svg>
					{name}
				</li>
			))}
		</ul>
	);
}
