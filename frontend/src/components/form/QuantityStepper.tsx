import { t } from "@/i18n";

interface QuantityStepperProps {
	/** What is being counted, e.g. an item's name; it names the buttons for assistive tech. */
	label: string;
	value: number;
	onChange: (value: number) => void;
	min?: number;
	max?: number;
	/** Extra classes for the stepper, e.g. `w-full` to stretch it across its row. */
	className?: string;
}

const BUTTON =
	"flex h-8 w-8 pointer-coarse:h-11 pointer-coarse:w-11 items-center justify-center border border-outline bg-surface text-base text-on-surface transition-colors enabled:cursor-pointer enabled:hover:border-primary enabled:hover:text-primary disabled:opacity-40";

/** A whole-number count changed with − and + buttons, kept within [min, max]. */
export function QuantityStepper({
	label,
	value,
	onChange,
	min = 0,
	max = 10,
	className = "",
}: Readonly<QuantityStepperProps>) {
	return (
		<fieldset className={`flex items-center gap-1 ${className}`.trim()} aria-label={label}>
			<button
				type="button"
				className={BUTTON}
				disabled={value <= min}
				onClick={() => onChange(Math.max(min, value - 1))}
				aria-label={t("components.quantityStepper.decrease", { name: label })}
			>
				−
			</button>
			<output
				className="min-w-8 flex-1 text-center text-sm font-medium tabular-nums"
				aria-live="polite"
			>
				{value}
			</output>
			<button
				type="button"
				className={BUTTON}
				disabled={value >= max}
				onClick={() => onChange(Math.min(max, value + 1))}
				aria-label={t("components.quantityStepper.increase", { name: label })}
			>
				+
			</button>
		</fieldset>
	);
}
