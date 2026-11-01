import { useState } from "react";
import { t } from "@/i18n";
import type { TrendPoint } from "../trainedPlayed";

const WIDTH = 480;
const HEIGHT = 160;
const LEFT = 28;
const RIGHT = 12;
const TOP = 14;
const BOTTOM = 26;
const decimal = (value: number) => value.toLocaleString("pt-PT", { maximumFractionDigits: 2 });

interface GoalsTrendProps {
	readonly points: readonly TrendPoint[];
	/** The games the block covered, as indexes into the points. */
	readonly band: readonly [number, number] | null;
	readonly label: string;
}

/** Goals conceded per game over time, with the block shaded behind. One line, so no legend. */
export function GoalsTrend({ points, band, label }: GoalsTrendProps) {
	const [hover, setHover] = useState<number | null>(null);
	const most = Math.max(1, ...points.map((p) => p.average));
	const x = (i: number) =>
		LEFT + (points.length > 1 ? (i / (points.length - 1)) * (WIDTH - LEFT - RIGHT) : 0);
	const y = (v: number) => TOP + (1 - v / most) * (HEIGHT - TOP - BOTTOM);
	const baseline = HEIGHT - BOTTOM;
	const shown = hover === null ? null : points[hover];

	return (
		<figure className="relative m-0">
			<svg
				viewBox={`0 0 ${WIDTH} ${HEIGHT}`}
				role="img"
				aria-label={label}
				className="h-auto w-full"
			>
				{band && (
					<rect
						x={x(band[0])}
						y={TOP - 8}
						width={Math.max(4, x(band[1]) - x(band[0]))}
						height={baseline - TOP + 8}
						className="fill-surface-container-high"
					/>
				)}
				<line x1={LEFT} y1={baseline} x2={WIDTH - RIGHT} y2={baseline} className="stroke-border" />
				<text x={LEFT - 6} y={y(most) + 4} textAnchor="end" className="fill-text-light text-[13px]">
					{decimal(most)}
				</text>
				<text
					x={LEFT - 6}
					y={baseline + 4}
					textAnchor="end"
					className="fill-text-light text-[13px]"
				>
					0
				</text>
				<polyline
					points={points.map((p, i) => `${x(i)},${y(p.average)}`).join(" ")}
					fill="none"
					strokeWidth={2}
					strokeLinejoin="round"
					strokeLinecap="round"
					className="stroke-on-surface"
				/>
				{points.map((point, index) => (
					<circle
						key={point.eventId}
						cx={x(index)}
						cy={y(point.average)}
						r={4}
						strokeWidth={2}
						className="fill-on-surface stroke-surface"
					/>
				))}
				<text x={x(0)} y={HEIGHT - 8} textAnchor="middle" className="fill-text-light text-[13px]">
					{t("coach.analysis.gameShort", { number: "1" })}
				</text>
				<text
					x={x(points.length - 1)}
					y={HEIGHT - 8}
					textAnchor="end"
					className="fill-text-light text-[13px]"
				>
					{t("coach.analysis.gameShort", { number: String(points.length) })}
				</text>
			</svg>
			{shown && hover !== null && (
				<figcaption
					className="pointer-events-none absolute top-0 -translate-x-1/2 rounded border border-border bg-surface px-2 py-1 text-[13px] text-on-surface shadow-sm"
					style={{ left: `${(x(hover) / WIDTH) * 100}%` }}
				>
					{shown.opponent}: {decimal(shown.average)}
				</figcaption>
			)}
			{points.map((point, index) => (
				<button
					key={point.eventId}
					type="button"
					aria-label={`${point.opponent}: ${decimal(point.average)}`}
					onMouseEnter={() => setHover(index)}
					onMouseLeave={() => setHover(null)}
					onFocus={() => setHover(index)}
					onBlur={() => setHover(null)}
					className="absolute size-7 -translate-x-1/2 -translate-y-1/2 cursor-default rounded-full"
					style={{
						left: `${(x(index) / WIDTH) * 100}%`,
						top: `${(y(point.average) / HEIGHT) * 100}%`,
					}}
				/>
			))}
		</figure>
	);
}
