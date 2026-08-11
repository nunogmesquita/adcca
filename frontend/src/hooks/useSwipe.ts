import { type RefObject, useRef } from "react";

interface UseSwipeOptions {
	/** Minimum horizontal distance (px) to trigger a swipe. Default: 50 */
	threshold?: number;
	onSwipeLeft: () => void;
	onSwipeRight: () => void;
}

/**
 * Returns touch event handlers for horizontal swipe detection.
 * Attach `onTouchStart` and `onTouchEnd` to the container element.
 */
export function useSwipe({ threshold = 50, onSwipeLeft, onSwipeRight }: UseSwipeOptions) {
	const touchStartX: RefObject<number | null> = useRef<number | null>(null);

	function onTouchStart(e: React.TouchEvent) {
		const touch = e.touches[0];
		if (touch) touchStartX.current = touch.clientX;
	}

	function onTouchEnd(e: React.TouchEvent) {
		if (touchStartX.current === null) return;
		const touch = e.changedTouches[0];
		if (!touch) return;
		const diff = touchStartX.current - touch.clientX;
		if (Math.abs(diff) > threshold) {
			if (diff > 0) onSwipeLeft();
			else onSwipeRight();
		}
		touchStartX.current = null;
	}

	return { onTouchStart, onTouchEnd };
}
