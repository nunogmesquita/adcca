import { useEffect } from "react";
import { useLocation } from "react-router";

export function ScrollToTop() {
	const { pathname } = useLocation();

	// biome-ignore lint/correctness/useExhaustiveDependencies: pathname is intentionally used as a trigger to scroll on route change
	useEffect(() => {
		window.scrollTo(0, 0);
	}, [pathname]);

	return null;
}
