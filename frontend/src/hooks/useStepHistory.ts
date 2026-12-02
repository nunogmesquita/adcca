import { useCallback, useEffect, useRef } from "react";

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

/** How long after a step change the page is checked again; the keyboard of a phone takes this long to go. */
const SETTLE_CHECKS_MS = [120, 400];

/**
 * Takes the visitor to the top of a new step. A phone can ignore the first scroll: a field of the
 * step just left (the code of the email check, say) may still hold the keyboard, which pans the
 * page and puts it back once it closes. So the field lets go first, and the page is looked at again
 * after a moment and taken up if it was left behind.
 */
function scrollToTop(): ReturnType<typeof setTimeout>[] {
	if (document.activeElement instanceof HTMLElement) document.activeElement.blur();
	window.scrollTo(0, 0);
	return SETTLE_CHECKS_MS.map((delay) =>
		setTimeout(() => {
			if (window.scrollY !== 0 || (window.visualViewport?.offsetTop ?? 0) !== 0) {
				window.scrollTo(0, 0);
			}
		}, delay),
	);
}

/**
 * Syncs multi-step form navigation with the browser history stack.
 *
 * - Advancing steps pushes a history entry (so back goes to the previous step)
 * - Back/forward browser buttons trigger step changes via popstate
 * - On the initial step, back leaves the page normally (no history entry was pushed)
 * - Terminal steps replace history so that back from success/uploads doesn't return to the form
 * - The returned goBack is for a form's own Voltar: it moves through history like the browser's
 *   back button, so that button never returns to the step just left
 */
export function useStepHistory<S extends string>({
	step,
	setStep,
	initialStep,
	exitSteps = [],
}: UseStepHistoryOptions<S>): (target: S) => void {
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

	// The steps of this visit in history order, and where the visitor is among them
	const entriesRef = useRef<S[]>([initialStep]);
	const positionRef = useRef(0);

	// The pending settle checks of the last step change; cleared when the form goes away, so none
	// fires on a page (or a test's document) that no longer exists
	const settleTimersRef = useRef<ReturnType<typeof setTimeout>[]>([]);
	useEffect(() => () => settleTimersRef.current.forEach(clearTimeout), []);

	// Replace the current history entry with the initial step state on mount
	// This ensures the first popstate after pressing back has our state format
	useEffect(() => {
		if (!initializedRef.current) {
			initializedRef.current = true;
			window.history.replaceState({ step: initialStep, position: 0 }, "");
		}
	}, [initialStep]);

	// Listen for popstate (browser back/forward)
	useEffect(() => {
		function handlePopstate(event: PopStateEvent) {
			const state = event.state as { step?: S; position?: number } | null;
			if (state?.step) {
				isPopstateRef.current = true;
				positionRef.current = state.position ?? positionRef.current;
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
		settleTimersRef.current.forEach(clearTimeout);
		settleTimersRef.current = scrollToTop();

		// If this change was triggered by popstate, don't push again
		if (isPopstateRef.current) {
			isPopstateRef.current = false;
			return;
		}

		// Terminal steps replace history — so back skips over the form
		if (exitSteps.includes(step)) {
			entriesRef.current[positionRef.current] = step;
			window.history.replaceState({ step, position: positionRef.current }, "");
			return;
		}

		// Normal step advancement — push a new entry
		positionRef.current += 1;
		entriesRef.current = [...entriesRef.current.slice(0, positionRef.current), step];
		window.history.pushState({ step, position: positionRef.current }, "");
	}, [step, exitSteps]);

	return useCallback((target: S) => {
		const position = entriesRef.current.lastIndexOf(target, positionRef.current - 1);
		// Not visited on this page (a flow that skipped it): nothing to go back through
		if (position === -1 || positionRef.current === 0) setStepRef.current(target);
		else window.history.go(position - positionRef.current);
	}, []);
}
