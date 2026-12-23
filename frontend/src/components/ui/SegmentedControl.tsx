export interface SegmentOption<T extends string> {
	readonly value: T;
	readonly label: string;
}

interface SegmentedControlProps<T extends string> {
	/** What the choice is, for screen readers ("Mostrar"). */
	readonly legend: string;
	/** Radio group name, unique on the page. */
	readonly name: string;
	readonly options: readonly SegmentOption<T>[];
	readonly value: T;
	readonly onChange: (value: T) => void;
	/** Segments share the full width (default), or sit side by side at their own width. */
	readonly fill?: boolean;
	readonly className?: string;
}

/**
 * Two or three modes of one panel as joined buttons ("Convocados | Disponíveis", "Da casa | À
 * experiência"), the same in every portal. Built on native radios, so arrow keys, one tab stop
 * and screen-reader semantics come for free; every segment is a 44 px touch target.
 */
export function SegmentedControl<T extends string>({
	legend,
	name,
	options,
	value,
	onChange,
	fill = true,
	className = "",
}: Readonly<SegmentedControlProps<T>>) {
	return (
		<fieldset
			className={`${fill ? "flex" : "inline-flex"} min-w-0 border border-outline ${className}`.trim()}
		>
			<legend className="sr-only">{legend}</legend>
			{options.map((option) => {
				const checked = option.value === value;
				return (
					<label
						key={option.value}
						className={`flex min-h-11 cursor-pointer items-center justify-center not-last:border-r not-last:border-outline px-3 text-center text-sm font-medium transition has-[:focus-visible]:outline-2 has-[:focus-visible]:outline-offset-2 has-[:focus-visible]:outline-primary sm:px-4 ${fill ? "flex-1" : ""} ${
							checked
								? "bg-navy-fill text-on-navy-fill"
								: "bg-surface text-on-surface hover:bg-surface-dim"
						}`}
					>
						<input
							type="radio"
							name={name}
							value={option.value}
							checked={checked}
							onChange={() => onChange(option.value)}
							className="sr-only"
						/>
						{option.label}
					</label>
				);
			})}
		</fieldset>
	);
}
