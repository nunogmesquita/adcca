import { useLayoutEffect, useRef } from "react";
import { useChartTheme } from "@/hooks/useChartTheme";
import type { Point } from "./linePath";
import type { Box } from "./plot";

interface ChartValue {
	/** Leave it out when the chart shows only one thing. */
	name?: string;
	value: string;
	color: string;
}

export interface ChartValues {
	title?: string;
	rows: readonly ChartValue[];
}

interface ValueBoxProps {
	/** Null hides the box. */
	values: ChartValues | null;
	/** The place it sits beside. */
	at: Point;
	/** It stays inside this part of the chart, unless it is larger. */
	within: Box;
}

const GAP = 10;

/** After the place, or before it when there is no room, and always between [start] and [end]. */
function beside(place: number, length: number, start: number, end: number): number {
	const after = place + GAP;
	const wanted = after + length > end ? place - GAP - length : after;
	return Math.max(start, Math.min(wanted, end - length));
}

/** The box with the values of the point being read, which a screen reader also says. */
export function ValueBox({ values, at, within }: Readonly<ValueBoxProps>) {
	const ct = useChartTheme();
	const box = useRef<HTMLDivElement>(null);
	// After every render, since the size of the box depends on what is in it.
	useLayoutEffect(() => {
		const element = box.current;
		if (!element) return;
		const x = beside(at.x, element.offsetWidth, within.left, within.right);
		const y = beside(at.y, element.offsetHeight, within.top, within.bottom);
		element.style.transform = `translate(${x}px, ${y}px)`;
	});
	return (
		<div ref={box} role="status" className="pointer-events-none absolute top-0 left-0">
			{values && (
				<div
					className="whitespace-nowrap rounded-lg border p-2.5 text-[12px]"
					style={{
						background: ct.tooltipBg,
						borderColor: ct.tooltipBorder,
						color: ct.tooltipText,
					}}
				>
					{values.title && <p>{values.title}</p>}
					{values.rows.map(({ name, value, color }) => (
						<p key={name ?? ""} className="py-1" style={{ color }}>
							{name ? `${name}: ${value}` : value}
						</p>
					))}
				</div>
			)}
		</div>
	);
}
