import { useId } from "react";
import { InfoTip } from "@/components/ui/InfoTip";

interface PercentToggleProps {
	label: string;
	/** What the discount is for, in a tooltip beside the label. */
	hint?: string;
	enabled: boolean;
	onEnabledChange: (on: boolean) => void;
	/** The percentage as typed ("" when not set). */
	value: string;
	onValueChange: (value: string) => void;
}

/**
 * An optional percentage on one line: a checkbox, a tooltip saying what it is for and, once
 * ticked, a small "__ %" box, sized for two or three digits rather than a full-width field.
 */
export function PercentToggle({
	label,
	hint,
	enabled,
	onEnabledChange,
	value,
	onValueChange,
}: Readonly<PercentToggleProps>) {
	const id = useId();
	return (
		<div>
			<div className="flex min-h-11 flex-wrap items-center gap-3">
				<label htmlFor={`${id}-on`} className="flex cursor-pointer items-center gap-2.5">
					<input
						id={`${id}-on`}
						type="checkbox"
						checked={enabled}
						onChange={(e) => onEnabledChange(e.target.checked)}
						className="checkbox-primary"
					/>
					<span className="text-sm text-on-surface">{label}</span>
				</label>
				{hint && <InfoTip title={label}>{hint}</InfoTip>}
				{enabled && (
					<span className="flex items-center gap-1.5">
						<input
							type="number"
							inputMode="numeric"
							min={1}
							max={100}
							step={1}
							required
							value={value}
							onChange={(e) => onValueChange(e.target.value)}
							aria-label={`${label} (%)`}
							className="form-input w-20 py-1.5 text-right"
						/>
						<span className="text-sm text-on-surface-variant">%</span>
					</span>
				)}
			</div>
		</div>
	);
}
