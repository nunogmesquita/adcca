import {
	type FocusEvent,
	type KeyboardEvent,
	type PointerEvent,
	useEffect,
	useRef,
	useState,
} from "react";
import type { Point } from "./linePath";

interface ActivePoint {
	index: number;
	/** How far down the pointer is. Null when the arrow keys chose the point. */
	y: number | null;
}

const ARROWS: Record<string, number> = { ArrowLeft: -1, ArrowRight: 1 };

/**
 * The point of a chart whose values are shown: the one under the pointer, or the one the arrow
 * keys are on. On a touch screen it stays after the finger lifts, until a tap somewhere else.
 */
export function useActivePoint(count: number, pointAt: (place: Point) => number | null) {
	const ref = useRef<HTMLDivElement>(null);
	const [chosen, setChosen] = useState<ActivePoint | null>(null);
	// The data can change under the pointer and leave fewer points.
	const active = chosen && chosen.index < count ? chosen : null;
	const isActive = active !== null;

	useEffect(() => {
		if (!isActive) return;
		const onTap = (event: Event) => {
			if (!ref.current?.contains(event.target as Node)) setChosen(null);
		};
		document.addEventListener("pointerdown", onTap);
		return () => document.removeEventListener("pointerdown", onTap);
	}, [isActive]);

	const under = (event: PointerEvent): ActivePoint | null => {
		const frame = event.currentTarget.getBoundingClientRect();
		const place = { x: event.clientX - frame.left, y: event.clientY - frame.top };
		const index = pointAt(place);
		return index === null ? null : { index, y: place.y };
	};
	const isTouch = (event: PointerEvent) => event.pointerType === "touch";

	const handlers = {
		onPointerDown: (event: PointerEvent) => setChosen(under(event)),
		onPointerMove: (event: PointerEvent) => {
			const next = under(event);
			if (next || !isTouch(event)) setChosen(next);
		},
		onPointerLeave: (event: PointerEvent) => {
			if (!isTouch(event)) setChosen(null);
		},
		// The browser took the touch over to scroll the page.
		onPointerCancel: () => setChosen(null),
		onFocus: (event: FocusEvent) => {
			// Only from the keyboard: a click or a tap has chosen its own point, or none.
			if (event.currentTarget.matches(":focus-visible")) setChosen({ index: 0, y: null });
		},
		onBlur: () => setChosen(null),
		onKeyDown: (event: KeyboardEvent) => {
			if (event.key === "Escape") setChosen(null);
			const move = ARROWS[event.key];
			if (!move) return;
			setChosen((now) => {
				const from = now?.index ?? (move > 0 ? -1 : count);
				return { index: Math.min(Math.max(from + move, 0), count - 1), y: null };
			});
		},
	};
	return { ref, active, handlers };
}
