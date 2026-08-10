import { useCallback, useState } from "react";
import { NAVIGABLE_STEPS, type NavigableStep } from "@/features/enrollment/enrollment.navigation";

export function useEnrollmentStepNavigation() {
	const [step, setStepRaw] = useState<NavigableStep>("athlete");
	const [maxStepIdx, setMaxStepIdx] = useState(0);
	const setStep = useCallback((s: NavigableStep) => {
		const idx = NAVIGABLE_STEPS.indexOf(s);
		setMaxStepIdx((prev) => Math.max(prev, idx));
		setStepRaw(s);
	}, []);
	const [showHoopiDialog, setShowHoopiDialog] = useState(false);

	return { step, setStep, maxStepIdx, showHoopiDialog, setShowHoopiDialog };
}
