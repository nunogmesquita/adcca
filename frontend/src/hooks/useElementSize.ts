import { type RefObject, useLayoutEffect, useRef, useState } from "react";

export interface ElementSize {
	width: number;
	height: number;
}

/** The room an element has on the page, kept up to date. Null while it has none. */
export function useElementSize<T extends HTMLElement>(): [RefObject<T | null>, ElementSize | null] {
	const ref = useRef<T>(null);
	const [size, setSize] = useState<ElementSize | null>(null);
	useLayoutEffect(() => {
		const element = ref.current;
		if (!element) return;
		const measure = () => {
			const { clientWidth: width, clientHeight: height } = element;
			setSize((now) => {
				if (width === 0 || height === 0) return null;
				return now?.width === width && now.height === height ? now : { width, height };
			});
		};
		// Once before the browser paints, so nothing flashes, and again whenever it changes.
		measure();
		const observer = new ResizeObserver(measure);
		observer.observe(element);
		return () => observer.disconnect();
	}, []);
	return [ref, size];
}
