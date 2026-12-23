export interface RatingOption<T extends string> {
	readonly value: T;
	readonly label: string;
}

interface RatingChoiceProps<T extends string> {
	/** What is being rated; read by screen readers. */
	readonly label: string;
	readonly options: readonly RatingOption<T>[];
	readonly value: T | null;
	/** Tapping the chosen answer again clears it. */
	readonly onChange: (value: T | null) => void;
	readonly disabled?: boolean;
}

/** A short row of answers where none is a valid answer. */
export function RatingChoice<T extends string>({
	label,
	options,
	value,
	onChange,
	disabled,
}: RatingChoiceProps<T>) {
	return (
		<fieldset className="relative m-0 inline-flex border-0 p-0">
			<legend className="sr-only">{label}</legend>
			{options.map((option) => (
				<button
					key={option.value}
					type="button"
					aria-pressed={value === option.value}
					disabled={disabled}
					onClick={() => onChange(value === option.value ? null : option.value)}
					className={`-ml-px min-h-11 min-w-11 cursor-pointer border px-2 text-sm font-semibold first:ml-0 disabled:cursor-default ${
						value === option.value
							? "border-navy-fill bg-navy-fill text-on-navy-fill"
							: "border-outline bg-surface text-on-surface hover:bg-surface-dim"
					}`}
				>
					{option.label}
				</button>
			))}
		</fieldset>
	);
}
