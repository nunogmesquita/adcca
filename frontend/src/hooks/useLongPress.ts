import type React from "react";
import { useRef } from "react";

/** How long a finger must stay down, in ms, before a press counts as long. */
export const LONG_PRESS_MS = 450;
const MOVE_TOLERANCE_PX = 8;

/**
 * Pointer handlers that call `onLongPress` when a press is held still, as phones do to start
 * selecting. `consumeClick` tells the click that follows a long press to do nothing, so the row
 * does not also open.
 */
export function useLongPress(onLongPress: () => void) {
	const timer = useRef<ReturnType<typeof setTimeout> | null>(null);
	const start = useRef<{ x: number; y: number } | null>(null);
	const fired = useRef(false);

	function cancel() {
		if (timer.current) clearTimeout(timer.current);
		timer.current = null;
		start.current = null;
	}

	return {
		handlers: {
			onPointerDown: (e: React.PointerEvent) => {
				fired.current = false;
				start.current = { x: e.clientX, y: e.clientY };
				timer.current = setTimeout(() => {
					fired.current = true;
					timer.current = null;
					onLongPress();
				}, LONG_PRESS_MS);
			},
			onPointerMove: (e: React.PointerEvent) => {
				const s = start.current;
				if (
					s &&
					(Math.abs(e.clientX - s.x) > MOVE_TOLERANCE_PX ||
						Math.abs(e.clientY - s.y) > MOVE_TOLERANCE_PX)
				) {
					cancel();
				}
			},
			onPointerUp: cancel,
			onPointerCancel: cancel,
			onPointerLeave: cancel,
			// The browser's own long-press menu would cover the selection.
			onContextMenu: (e: React.MouseEvent) => {
				if (fired.current) e.preventDefault();
			},
		},
		/** True once, for the click right after a long press. */
		consumeClick(): boolean {
			const was = fired.current;
			fired.current = false;
			return was;
		},
	};
}
