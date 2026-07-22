import { useEffect, useRef } from "react";
import type { Step } from "../enrollment.constants";
import { STEPS } from "../enrollment.constants";
import { enrollmentTexts as t } from "../enrollment.texts";

interface StepIndicatorProps {
	current: Step;
	maxStepIdx: number;
	onStepClick: (s: Step) => void;
}

const STEP_LABELS: { key: Step; label: string }[] = STEPS.map((key) => ({
	key,
	label: t.steps[key],
}));

export function StepIndicator({ current, maxStepIdx, onStepClick }: Readonly<StepIndicatorProps>) {
	const currentIdx = STEP_LABELS.findIndex((s) => s.key === current);
	const containerRef = useRef<HTMLDivElement>(null);
	const stepRefs = useRef<(HTMLDivElement | null)[]>([]);

	useEffect(() => {
		const el = stepRefs.current[currentIdx];
		if (el && containerRef.current) {
			el.scrollIntoView({ behavior: "smooth", inline: "center", block: "nearest" });
		}
	}, [currentIdx]);

	return (
		<div
			ref={containerRef}
			className="mb-8 flex items-center justify-between gap-1 overflow-x-auto"
		>
			{STEP_LABELS.map((s, i) => {
				const reachable = i <= maxStepIdx;
				return (
					<button
						key={s.key}
						type="button"
						ref={(el) => {
							stepRefs.current[i] = el as HTMLDivElement | null;
						}}
						disabled={!reachable}
						className={`flex shrink-0 items-center ${reachable ? "cursor-pointer" : "cursor-not-allowed opacity-50"}`}
						onClick={() => onStepClick(s.key)}
					>
						<div
							className={`flex h-7 w-7 items-center justify-center rounded-full text-[10px] font-bold ${i <= currentIdx ? "bg-primary text-white" : "bg-border text-text-light"}`}
						>
							{i + 1}
						</div>
						<span
							className={`ml-1 hidden text-[10px] font-medium sm:inline ${i <= currentIdx ? "text-primary" : "text-text-light"}`}
						>
							{s.label}
						</span>
						{i < STEP_LABELS.length - 1 && (
							<div
								className={`mx-1 h-0.5 w-3 sm:mx-2 sm:w-4 ${i < currentIdx ? "bg-primary" : "bg-border"}`}
							/>
						)}
					</button>
				);
			})}
		</div>
	);
}
