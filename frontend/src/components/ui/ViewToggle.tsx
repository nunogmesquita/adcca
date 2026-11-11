export interface ViewOption<T extends string> {
	readonly value: T;
	/** Read by screen readers and shown as the tooltip; the button itself is the icon. */
	readonly label: string;
	/** Material Symbols name. */
	readonly icon: string;
}

interface ViewToggleProps<T extends string> {
	/** What the choice is about, e.g. "Vista"; read by screen readers. */
	readonly legend: string;
	/** Radio group name, unique on the page. */
	readonly name: string;
	readonly options: readonly ViewOption<T>[];
	readonly value: T;
	readonly onChange: (value: T) => void;
	readonly className?: string;
}

/**
 * Icon switch between ways of showing the same list, e.g. a table and a photo grid. Built on
 * native radio buttons, so arrow keys and screen-reader semantics come for free.
 */
export function ViewToggle<T extends string>({
	legend,
	name,
	options,
	value,
	onChange,
	className = "",
}: ViewToggleProps<T>) {
	return (
		<fieldset className={`shrink-0 ${className}`}>
			<legend className="sr-only">{legend}</legend>
			<div className="flex overflow-hidden rounded-lg border border-border bg-surface">
				{options.map((option) => (
					<label key={option.value} className="relative" title={option.label}>
						<input
							type="radio"
							name={name}
							value={option.value}
							checked={value === option.value}
							onChange={() => onChange(option.value)}
							className="peer sr-only"
						/>
						<span className="flex h-11 w-11 cursor-pointer items-center justify-center text-text-light transition hover:text-on-surface peer-checked:bg-navy peer-checked:text-white peer-focus-visible:outline-2 peer-focus-visible:-outline-offset-2 peer-focus-visible:outline-primary md:h-9 md:w-10">
							<span className="material-symbols-outlined text-[20px]" aria-hidden="true">
								{option.icon}
							</span>
							<span className="sr-only">{option.label}</span>
						</span>
					</label>
				))}
			</div>
		</fieldset>
	);
}
