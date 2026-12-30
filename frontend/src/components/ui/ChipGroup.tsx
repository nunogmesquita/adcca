import { Icon } from "./Icon";
export interface ChipOption<T extends string> {
	readonly value: T;
	readonly label: string;
	/** Shown but can't be picked (a size that sold out). Say why in the label. */
	readonly disabled?: boolean;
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
	/** Native required radios, so an unanswered group is caught when the form is checked. */
	readonly required?: boolean;
	/** Shown under the chips, e.g. "Escolhe uma opção." */
	readonly error?: string | null;
	/** Extra context under the question. */
	readonly hint?: string;
	readonly className?: string;
	/** Wrap onto more lines on a phone instead of scrolling sideways, so every choice stays in view. */
	readonly wrap?: boolean;
	/** Chips of equal width filling the row (one per line on a phone), for a few long labels. */
	readonly fill?: boolean;
}

// Only a chip still to be picked changes under the mouse: the light grey would hide the white text
// of the picked one.
const PICKED =
	"border-navy-fill bg-navy-fill text-on-navy-fill in-[.public-site]:peer-checked:border-primary in-[.public-site]:peer-checked:bg-primary in-[.public-site]:peer-checked:text-white";
const UNPICKED =
	"border-outline bg-surface text-on-surface hover:bg-surface-dim in-[.public-site]:hover:border-primary";

/**
 * Single choice shown as a row of chips. Built on native radio buttons, so arrow keys, one tab
 * stop and screen-reader semantics come for free. On narrow screens the row scrolls sideways
 * instead of wrapping into a tall block. The picked chip is navy in the portals and red on the
 * public site.
 */
export function ChipGroup<T extends string>({
	legend,
	hideLegend = false,
	name,
	options,
	value,
	onChange,
	required = false,
	error,
	hint,
	className = "",
	wrap = false,
	fill = false,
}: ChipGroupProps<T>) {
	return (
		<fieldset className={`min-w-0 ${className}`}>
			<legend className={hideLegend ? "sr-only" : "text-label mb-3 text-on-surface"}>
				{legend}
			</legend>
			{hint && <p className="text-body-sm -mt-2 mb-3 text-text-muted">{hint}</p>}
			<div
				className={
					fill
						? "grid grid-cols-1 gap-2 sm:grid-flow-col sm:auto-cols-fr"
						: wrap
							? "flex flex-wrap gap-2"
							: "-mx-4 flex gap-2 overflow-x-auto px-4 pb-2 [scrollbar-width:thin] sm:mx-0 sm:flex-wrap sm:overflow-visible sm:px-0"
				}
			>
				{options.map((option) => (
					<label key={option.value} className={`relative ${fill ? "" : "shrink-0"}`}>
						<input
							type="radio"
							name={name}
							value={option.value}
							checked={value === option.value}
							onChange={() => onChange(option.value)}
							required={required}
							disabled={option.disabled}
							aria-invalid={error ? true : undefined}
							className="peer sr-only"
						/>
						<span
							className={`text-body-md flex min-h-11 min-w-14 cursor-pointer items-center justify-center border px-4 font-semibold tabular-nums transition peer-disabled:cursor-not-allowed peer-disabled:border-outline peer-disabled:bg-surface-dim peer-disabled:text-text-muted in-[.public-site]:peer-disabled:border-outline peer-focus-visible:outline-2 peer-focus-visible:outline-offset-2 peer-focus-visible:outline-primary ${value === option.value ? PICKED : UNPICKED} ${fill ? "h-full text-center" : ""}`}
						>
							{option.label}
						</span>
					</label>
				))}
			</div>
			{error && (
				<p className="text-body-sm mt-1 flex items-start gap-1 text-status-danger-text">
					<Icon name="error" size={18} />
					{error}
				</p>
			)}
		</fieldset>
	);
}
