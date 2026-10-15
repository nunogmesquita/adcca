import { t } from "@/i18n";

export interface StepperStep<K extends string> {
	readonly key: K;
	readonly label: string;
}

interface StepperProps<K extends string> {
	readonly steps: readonly StepperStep<K>[];
	readonly current: K;
	/** Index of the furthest step reached; earlier steps can be revisited. Defaults to the current one. */
	readonly maxReachedIdx?: number;
	/** Makes reached steps clickable. */
	readonly onStepClick?: (key: K) => void;
	/** Names the progress for screen readers, e.g. "Progresso da inscrição". */
	readonly label?: string;
}

/**
 * Where the visitor is in a multi-step form. Phones show "Passo 2 de 6 · Atleta" over a segmented
 * bar; wider screens list every step by name. Reached steps can be revisited when onStepClick is set.
 */
export function Stepper<K extends string>({
	steps,
	current,
	maxReachedIdx,
	onStepClick,
	label = t("components.stepper.label"),
}: StepperProps<K>) {
	const currentIdx = Math.max(
		0,
		steps.findIndex((s) => s.key === current),
	);
	const reached = Math.max(maxReachedIdx ?? currentIdx, currentIdx);
	const currentStep = steps[currentIdx];

	return (
		<nav aria-label={label} className="mb-8">
			<p className="text-label mb-2 text-on-surface sm:hidden" aria-hidden="true">
				{t("components.stepper.position", { current: currentIdx + 1, total: steps.length })}
				{currentStep && <span className="text-text-muted"> · {currentStep.label}</span>}
			</p>
			<ol className="flex gap-1.5 sm:gap-2">
				{steps.map((step, i) => {
					const isCurrent = i === currentIdx;
					const isDone = i < currentIdx;
					const clickable = Boolean(onStepClick) && i <= reached && !isCurrent;
					const bar =
						isCurrent || isDone ? "bg-primary" : i <= reached ? "bg-primary/40" : "bg-outline";
					const text = isCurrent
						? "text-on-surface"
						: i <= reached
							? "text-on-surface-variant"
							: "text-text-muted";
					const content = (
						<>
							<span className={`block h-1.5 w-full ${bar}`} aria-hidden="true" />
							<span className={`text-body-sm mt-2 hidden font-semibold sm:block ${text}`}>
								<span className="tabular-nums">{i + 1}.</span> {step.label}
							</span>
							<span className="sr-only sm:hidden">
								{i + 1}. {step.label}
							</span>
						</>
					);
					return (
						<li
							key={step.key}
							className="min-w-0 flex-1"
							aria-current={isCurrent ? "step" : undefined}
						>
							{clickable ? (
								<button
									type="button"
									onClick={() => onStepClick?.(step.key)}
									className="block w-full cursor-pointer text-left focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-primary"
								>
									{content}
								</button>
							) : (
								<span className="block">{content}</span>
							)}
						</li>
					);
				})}
			</ol>
		</nav>
	);
}
