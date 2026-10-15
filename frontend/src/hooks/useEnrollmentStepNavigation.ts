import { useCallback, useState } from "react";
import { NAVIGABLE_STEPS, type NavigableStep } from "@/features/enrollment/enrollment.navigation";

export function useEnrollmentStepNavigation() {
	const [step, setStepRaw] = useState<NavigableStep>(NAVIGABLE_STEPS[0] ?? "activities");
	const [maxStepIdx, setMaxStepIdx] = useState(0);
	const setStep = useCallback((s: NavigableStep) => {
		const idx = NAVIGABLE_STEPS.indexOf(s);
		setMaxStepIdx((prev) => Math.max(prev, idx));
		setStepRaw(s);
	}, []);

	return { step, setStep, maxStepIdx };
}
