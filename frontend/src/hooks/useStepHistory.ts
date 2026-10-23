import { useEffect, useRef } from "react";

interface UseStepHistoryOptions<S extends string> {
	/** Current step value */
	step: S;
	/** Setter called when the user navigates back/forward via the browser */
	setStep: (step: S) => void;
	/** The first step in the flow — pressing back here leaves the page */
	initialStep: S;
	/**
	 * Terminal steps (e.g. "success", "uploads") that replace the current
	 * history entry instead of pushing a new one.
	 * After reaching a terminal step, pressing back skips over the form entirely.
	 */
	exitSteps?: S[];
}

/**
 * Syncs multi-step form navigation with the browser history stack.
 *
 * - Advancing steps pushes a history entry (so back goes to the previous step)
 * - Back/forward browser buttons trigger step changes via popstate
 * - On the initial step, back leaves the page normally (no history entry was pushed)
 * - Terminal steps replace history so that back from success/uploads doesn't return to the form
 */
export function useStepHistory<S extends string>({
	step,
	setStep,
	initialStep,
	exitSteps = [],
}: UseStepHistoryOptions<S>): void {
	// Track whether the current step change was triggered by popstate
	// to avoid pushing a duplicate history entry
	const isPopstateRef = useRef(false);

	// Track the previous step to detect changes
	const prevStepRef = useRef<S>(step);

	// Track whether we've done initial setup
	const initializedRef = useRef(false);

	// Store the latest setStep in a ref to avoid stale closures in the event listener
	const setStepRef = useRef(setStep);
	setStepRef.current = setStep;

	// Replace the current history entry with the initial step state on mount
	// This ensures the first popstate after pressing back has our state format
	useEffect(() => {
		if (!initializedRef.current) {
			initializedRef.current = true;
			window.history.replaceState({ step: initialStep }, "");
		}
	}, [initialStep]);

	// Listen for popstate (browser back/forward)
	useEffect(() => {
		function handlePopstate(event: PopStateEvent) {
			const state = event.state as { step?: S } | null;
			if (state?.step) {
				isPopstateRef.current = true;
				setStepRef.current(state.step);
			}
			// If state is null/undefined, the browser navigated away from our page
			// — React Router will handle it naturally
		}

		window.addEventListener("popstate", handlePopstate);
		return () => window.removeEventListener("popstate", handlePopstate);
	}, []);

	// Push/replace history when step changes (not on popstate, not on mount)
	useEffect(() => {
		const prevStep = prevStepRef.current;
		prevStepRef.current = step;

		// Skip the initial render (step hasn't actually changed)
		if (prevStep === step) return;

		// A new step starts at the top: otherwise a shorter step inherits the old scroll position and
		// the browser clamps it, leaving the visitor looking at the navigation buttons.
		window.scrollTo(0, 0);

		// If this change was triggered by popstate, don't push again
		if (isPopstateRef.current) {
			isPopstateRef.current = false;
			return;
		}

		// Terminal steps replace history — so back skips over the form
		if (exitSteps.includes(step)) {
			window.history.replaceState({ step }, "");
			return;
		}

		// Normal step advancement — push a new entry
		window.history.pushState({ step }, "");
	}, [step, exitSteps]);
}
