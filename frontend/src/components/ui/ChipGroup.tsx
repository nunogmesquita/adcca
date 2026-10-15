export interface ChipOption<T extends string> {
	readonly value: T;
	readonly label: string;
}

interface ChipGroupProps<T extends string> {
	/** Question the chips answer; read by screen readers, shown unless `hideLegend`. */
	readonly legend: string;
	readonly hideLegend?: boolean;
	/** Radio group name, unique on the page. */
	readonly name: string;
	readonly options: readonly ChipOption<T>[];
	readonly value: T | null;
	readonly onChange: (value: T) => void;
	readonly className?: string;
}

/**
 * Single choice shown as a row of chips. Built on native radio buttons, so arrow keys, one tab
 * stop and screen-reader semantics come for free. On narrow screens the row scrolls sideways
 * with snap points instead of wrapping into a tall block.
 */
export function ChipGroup<T extends string>({
	legend,
	hideLegend = false,
	name,
	options,
	value,
	onChange,
	className = "",
}: ChipGroupProps<T>) {
	return (
		<fieldset className={`min-w-0 ${className}`}>
			<legend className={hideLegend ? "sr-only" : "text-label mb-3 text-on-surface"}>
				{legend}
			</legend>
			<div className="-mx-4 flex snap-x gap-2 overflow-x-auto px-4 pb-2 [scrollbar-width:thin] sm:mx-0 sm:flex-wrap sm:overflow-visible sm:px-0">
				{options.map((option) => (
					<label key={option.value} className="relative shrink-0 snap-start">
						<input
							type="radio"
							name={name}
							value={option.value}
							checked={value === option.value}
							onChange={() => onChange(option.value)}
							className="peer sr-only"
						/>
						<span className="text-body-md flex min-h-11 min-w-14 cursor-pointer items-center justify-center border border-outline bg-surface px-4 font-semibold tabular-nums text-on-surface transition hover:border-primary peer-checked:border-primary peer-checked:bg-primary peer-checked:text-white peer-focus-visible:outline-2 peer-focus-visible:outline-offset-2 peer-focus-visible:outline-primary">
							{option.label}
						</span>
					</label>
				))}
			</div>
		</fieldset>
	);
}
