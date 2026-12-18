import { useCallback, useEffect, useRef, useState } from "react";

/** What can be dragged and what it can be dropped on: a player on court, on the bench, or an empty place. */
export interface DragSpot {
	kind: "court" | "bench" | "empty";
	id: string;
}

export interface DragState {
	from: DragSpot;
	label: string;
	x: number;
	y: number;
}

/** A mouse starts dragging after this many px; a finger after holding still this long. */
const MOVE_PX = 8;
const HOLD_MS = 250;

const spotAt = (x: number, y: number): DragSpot | null => {
	const el = document.elementFromPoint(x, y)?.closest<HTMLElement>("[data-drop-kind]");
	const kind = el?.dataset.dropKind;
	const id = el?.dataset.dropId;
	return kind && id ? { kind: kind as DragSpot["kind"], id } : null;
};

/**
 * Drag a player onto another, with the mouse or a finger. A finger has to hold still a moment first,
 * so the page still scrolls under a quick swipe; once dragging, the page holds still. A press that
 * never became a drag stays a tap.
 */
export function useCourtDrag(onDrop: (from: DragSpot, to: DragSpot) => void, enabled: boolean) {
	const [drag, setDrag] = useState<DragState | null>(null);
	const pending = useRef<{
		from: DragSpot;
		label: string;
		x: number;
		y: number;
		timer: number | null;
		pointerId: number;
	} | null>(null);
	const dragging = useRef(false);
	const swallowClick = useRef(false);
	const dropRef = useRef(onDrop);
	dropRef.current = onDrop;

	const stop = useCallback(() => {
		if (pending.current?.timer) window.clearTimeout(pending.current.timer);
		pending.current = null;
		dragging.current = false;
		setDrag(null);
	}, []);

	useEffect(() => {
		const move = (e: PointerEvent) => {
			const p = pending.current;
			if (!p || e.pointerId !== p.pointerId) return;
			if (!dragging.current) {
				const far = Math.hypot(e.clientX - p.x, e.clientY - p.y) > MOVE_PX;
				if (e.pointerType === "mouse" && far) dragging.current = true;
				else if (far) {
					// A finger that moves before the hold is a scroll, not a drag.
					stop();
					return;
				} else return;
			}
			setDrag({ from: p.from, label: p.label, x: e.clientX, y: e.clientY });
		};
		const up = (e: PointerEvent) => {
			const p = pending.current;
			if (!p || e.pointerId !== p.pointerId) return;
			if (dragging.current) {
				swallowClick.current = true;
				// Dropped elsewhere, the click never reaches the button: forget it soon after.
				window.setTimeout(() => {
					swallowClick.current = false;
				}, 100);
				const to = spotAt(e.clientX, e.clientY);
				if (to && !(to.kind === p.from.kind && to.id === p.from.id)) dropRef.current(p.from, to);
			}
			stop();
		};
		// While a finger drags, the page must not scroll under it.
		const touchMove = (e: TouchEvent) => {
			if (dragging.current) e.preventDefault();
		};
		window.addEventListener("pointermove", move);
		window.addEventListener("pointerup", up);
		window.addEventListener("pointercancel", stop);
		window.addEventListener("touchmove", touchMove, { passive: false });
		return () => {
			window.removeEventListener("pointermove", move);
			window.removeEventListener("pointerup", up);
			window.removeEventListener("pointercancel", stop);
			window.removeEventListener("touchmove", touchMove);
		};
	}, [stop]);

	/** Props for something that can be dragged and dropped on; spread them on its button. */
	const handle = useCallback(
		(spot: DragSpot, label: string) => ({
			"data-drop-kind": spot.kind,
			"data-drop-id": spot.id,
			onPointerDown: (e: React.PointerEvent) => {
				if (!enabled || spot.kind === "empty" || e.button !== 0) return;
				const { clientX: x, clientY: y, pointerId } = e;
				const timer =
					e.pointerType === "mouse"
						? null
						: window.setTimeout(() => {
								dragging.current = true;
								setDrag({ from: spot, label, x, y });
								navigator.vibrate?.(15);
							}, HOLD_MS);
				pending.current = { from: spot, label, x, y, timer, pointerId };
			},
			onClickCapture: (e: React.MouseEvent) => {
				// The click that ends a drag is not a tap.
				if (swallowClick.current) {
					swallowClick.current = false;
					e.stopPropagation();
					e.preventDefault();
				}
			},
			onContextMenu: (e: React.MouseEvent) => {
				// A long press on a phone would open the menu instead of dragging.
				if (pending.current) e.preventDefault();
			},
		}),
		[enabled],
	);

	return { drag, handle };
}
