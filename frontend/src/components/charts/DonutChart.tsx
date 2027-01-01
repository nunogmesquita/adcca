import { ChartFrame } from "./ChartFrame";
import type { Point } from "./linePath";

interface DonutSlice {
	name: string;
	value: number;
	color: string;
}

interface DonutChartProps {
	/** What the chart shows, for a screen reader. */
	label: string;
	slices: readonly DonutSlice[];
	/** Writes a value, in the box beside the slice being read. */
	format: (value: number) => string;
}

const SIDE = 176;
const CENTRE = SIDE / 2;
const INNER = 40;
const OUTER = 70;
const EDGE = 5;
/** An arc that ended where it starts would not be drawn, so a slice stops just short of a full turn. */
const FULL_TURN = 2 * Math.PI * 0.99999;

/** Angles start at three o'clock and grow anticlockwise. */
const onCircle = (radius: number, angle: number): Point => ({
	x: CENTRE + radius * Math.cos(angle),
	y: CENTRE - radius * Math.sin(angle),
});

const at = ({ x, y }: Point) => `${x.toFixed(3)},${y.toFixed(3)}`;

function slicePath(from: number, to: number): string {
	const end = Math.min(to, from + FULL_TURN);
	const large = end - from > Math.PI ? 1 : 0;
	return [
		`M${at(onCircle(OUTER, from))}`,
		`A${OUTER},${OUTER},0,${large},0,${at(onCircle(OUTER, end))}`,
		`L${at(onCircle(INNER, end))}`,
		`A${INNER},${INNER},0,${large},1,${at(onCircle(INNER, from))}Z`,
	].join("");
}

/** The parts of a whole as a ring, in the order given. A part worth nothing, or less, is left out. */
export function DonutChart({ label, slices, format }: Readonly<DonutChartProps>) {
	const worth = slices.filter(({ value }) => value > 0);
	const total = worth.reduce((sum, { value }) => sum + value, 0);
	let turned = 0;
	const parts = worth.map((slice) => {
		const from = turned;
		turned += (slice.value / total) * 2 * Math.PI;
		return { ...slice, from, to: turned };
	});

	const sliceAt = ({ x, y }: Point): number | null => {
		const across = x - CENTRE;
		const up = CENTRE - y;
		const distance = Math.hypot(across, up);
		if (distance < INNER || distance > OUTER) return null;
		const angle = (Math.atan2(up, across) + 2 * Math.PI) % (2 * Math.PI);
		const index = parts.findIndex(({ to }) => angle < to);
		return index === -1 ? null : index;
	};

	return (
		<div className="relative h-44 w-44 shrink-0">
			{parts.length > 0 && (
				<ChartFrame
					label={label}
					count={parts.length}
					pointAt={sliceAt}
					placeOf={(index) => {
						const { from = 0, to = 0 } = parts[index] ?? {};
						return onCircle((INNER + OUTER) / 2, (from + to) / 2);
					}}
					valuesOf={(index) => {
						const part = parts[index];
						if (!part) return { rows: [] };
						return { rows: [{ name: part.name, value: format(part.value), color: "#808080" }] };
					}}
					within={{ left: EDGE, top: EDGE, right: SIDE - EDGE, bottom: SIDE - EDGE }}
				>
					{() =>
						parts.map(({ name, color, from, to }) => (
							<path key={name} d={slicePath(from, to)} fill={color} stroke="#fff" />
						))
					}
				</ChartFrame>
			)}
		</div>
	);
}
