import { useId } from "react";
import { Icon } from "@/components/ui";
import { REQUIRED_MARK } from "./FormField";

export interface ChoiceCardOption<T extends string> {
	readonly value: T;
	readonly label: string;
	/** What choosing this means, in a line or two. */
	readonly description: string;
	/** Material Symbols icon name. */
	readonly icon?: string;
}

interface ChoiceCardsProps<T extends string> {
	/** Question the cards answer. */
	readonly legend?: string;
	/** Read by screen readers only, when a heading above already asks the question. */
	readonly hideLegend?: boolean;
	/** Radio group name, unique on the page. */
	readonly name: string;
	readonly options: readonly ChoiceCardOption<T>[];
	readonly value: T | null;
	readonly onChange: (value: T) => void;
	/** Native required radios with a red asterisk on the question. */
	readonly required?: boolean;
	/** Shown under the cards, e.g. "Escolhe uma opção." */
	readonly error?: string | null;
	readonly className?: string;
}

/**
 * Single choice between a few options that each need a short explanation, shown as large cards.
 * Built on native radio buttons, so arrow keys, one tab stop and screen-reader semantics come
 * for free. Side by side when the container has room, stacked when it does not.
 */
export function ChoiceCards<T extends string>({
	legend,
	hideLegend = false,
	name,
	options,
	value,
	onChange,
	required = false,
	error,
	className = "",
}: ChoiceCardsProps<T>) {
	const id = useId();
	const errorId = error ? `${id}-error` : undefined;

	return (
		<fieldset className={`min-w-0 ${className}`} aria-describedby={errorId}>
			<legend
				className={
					hideLegend
						? "sr-only"
						: `text-label mb-3 text-on-surface ${required ? REQUIRED_MARK : ""}`
				}
			>
				{legend}
			</legend>
			<div className="grid grid-cols-[repeat(auto-fit,minmax(min(100%,15rem),1fr))] gap-3">
				{options.map((option) => {
					const labelId = `${id}-${option.value}-label`;
					const descriptionId = `${id}-${option.value}-description`;
					return (
						<label key={option.value} className="relative flex cursor-pointer">
							<input
								type="radio"
								name={name}
								value={option.value}
								checked={value === option.value}
								onChange={() => onChange(option.value)}
								required={required}
								aria-invalid={error ? true : undefined}
								aria-labelledby={labelId}
								aria-describedby={descriptionId}
								className="peer sr-only"
							/>
							<span className="flex w-full items-start gap-3 border-2 border-outline bg-surface p-4 transition hover:border-navy-fill peer-checked:border-navy-fill peer-checked:bg-bg-light in-[.public-site]:hover:border-primary in-[.public-site]:peer-checked:border-primary in-[.public-site]:peer-checked:bg-primary/5 peer-focus-visible:outline-2 peer-focus-visible:outline-offset-2 peer-focus-visible:outline-primary peer-checked:[&_.choice-check]:opacity-100">
								{option.icon && (
									<Icon
										name={option.icon}
										size={28}
										className="text-navy-ink in-[.public-site]:text-primary"
									/>
								)}
								<span className="flex min-w-0 flex-1 flex-col gap-1">
									<span id={labelId} className="text-headline-sm text-on-surface">
										{option.label}
									</span>
									<span
										id={descriptionId}
										className="text-body-sm text-left text-on-surface-variant"
									>
										{option.description}
									</span>
								</span>
								<Icon
									name="check_circle"
									size={24}
									className="choice-check text-navy-ink opacity-0 in-[.public-site]:text-primary"
								/>
							</span>
						</label>
					);
				})}
			</div>
			{error && (
				<p
					id={errorId}
					className="text-body-sm mt-2 flex items-start gap-1 text-status-danger-text"
				>
					<Icon name="error" size={18} />
					{error}
				</p>
			)}
		</fieldset>
	);
}
