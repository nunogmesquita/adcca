import { useEffect, useState } from "react";

const QUERY = "(prefers-reduced-motion: reduce)";

function matches(): boolean {
	return typeof window !== "undefined" && typeof window.matchMedia === "function"
		? window.matchMedia(QUERY).matches
		: false;
}

/** True when the visitor has asked their device for less motion; follows changes live. */
export function usePrefersReducedMotion(): boolean {
	const [reduced, setReduced] = useState(matches);

	useEffect(() => {
		if (typeof window.matchMedia !== "function") return;
		const mql = window.matchMedia(QUERY);
		const onChange = () => setReduced(mql.matches);
		mql.addEventListener("change", onChange);
		return () => mql.removeEventListener("change", onChange);
	}, []);

	return reduced;
}
