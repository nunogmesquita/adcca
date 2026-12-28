import { useEffect, useState } from "react";
import { IconButton } from "@/components/ui/IconButton";
import { t } from "@/i18n";

/** How far down a page has to be before the button is worth showing, in pixels. */
const SHOWN_FROM = 400;
const GAP = 12;

/** How far from the bottom the button has to stay to clear any bar or card fixed there, or null. */
function clearance(): number | null {
	const tops = [...document.querySelectorAll("[data-bottom-bar]")]
		.map((bar) => bar.getBoundingClientRect())
		.filter((box) => box.height > 0 && box.top < window.innerHeight)
		.map((box) => window.innerHeight - box.top + GAP);
	return tops.length > 0 ? Math.max(...tops) : null;
}

/**
 * A small button in the bottom right corner that goes back to the top of a long page. It shows once
 * the page is scrolled, above the phone's tabs and any element marked `data-bottom-bar`.
 */
export function BackToTop() {
	const [shown, setShown] = useState(false);
	const [bottom, setBottom] = useState<number | null>(null);

	useEffect(() => {
		const update = () => {
			setShown(window.scrollY > SHOWN_FROM);
			setBottom(clearance());
		};
		update();
		window.addEventListener("scroll", update, { passive: true });
		window.addEventListener("resize", update);
		return () => {
			window.removeEventListener("scroll", update);
			window.removeEventListener("resize", update);
		};
	}, []);

	if (!shown) return null;
	const calm = window.matchMedia?.("(prefers-reduced-motion: reduce)").matches;
	return (
		<IconButton
			icon="arrow_upward"
			label={t("common.panel.backToTop")}
			tone="primary"
			size="md"
			bordered
			className="fixed right-4 bottom-[calc(4.5rem+env(safe-area-inset-bottom))] z-20 rounded-lg bg-surface shadow-lg md:right-6 md:bottom-6 print:hidden"
			style={bottom == null ? undefined : { bottom }}
			onClick={() => window.scrollTo({ top: 0, behavior: calm ? "auto" : "smooth" })}
		/>
	);
}
