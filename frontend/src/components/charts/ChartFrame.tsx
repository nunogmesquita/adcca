import type { ReactNode } from "react";
import type { Point } from "./linePath";
import type { Box } from "./plot";
import { useActivePoint } from "./useActivePoint";
import { type ChartValues, ValueBox } from "./ValueBox";

interface ChartFrameProps {
	/** What the chart shows, for a screen reader. */
	label: string;
	/** How many points there are to read. */
	count: number;
	/** The point at a place in the chart, if there is one. */
	pointAt: (place: Point) => number | null;
	/** Where the values of a point are shown, given how far down the pointer is, if it is there. */
	placeOf: (index: number, pointerY: number | null) => Point;
	valuesOf: (index: number) => ChartValues;
	/** Where the box with the values may go. */
	within: Box;
	/** What to draw, given the point being read. */
	children: (active: number | null) => ReactNode;
}

/**
 * The surface every chart is drawn on. It fills the positioned element around it, and shows the
 * values of a point under the pointer, on a tap, or as the arrow keys go through them.
 */
export function ChartFrame({
	label,
	count,
	pointAt,
	placeOf,
	valuesOf,
	within,
	children,
}: Readonly<ChartFrameProps>) {
	const { ref, active, handlers } = useActivePoint(count, pointAt);
	return (
		<div
			ref={ref}
			role="application"
			aria-label={label}
			// biome-ignore lint/a11y/noNoninteractiveTabindex: the arrow keys go through the values
			tabIndex={0}
			className="absolute inset-0 cursor-default touch-pan-y touch-pinch-zoom focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary"
			{...handlers}
		>
			<svg aria-hidden="true" className="block h-full w-full">
				{children(active?.index ?? null)}
			</svg>
			<ValueBox
				values={active && valuesOf(active.index)}
				at={active ? placeOf(active.index, active.y) : { x: 0, y: 0 }}
				within={within}
			/>
		</div>
	);
}
