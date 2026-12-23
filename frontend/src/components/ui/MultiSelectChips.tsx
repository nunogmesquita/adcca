import { choiceClasses } from "./choiceStyles";
import { ICONS, Icon } from "./Icon";

interface MultiSelectChipsProps {
	options: readonly string[];
	selected: readonly string[];
	onChange: (selected: string[]) => void;
	label?: string;
	disabled?: boolean;
	/** What a chip reads, when the option is a code. */
	labelOf?: (option: string) => string;
}

/** Any number of a few options, each a chip that is ticked when picked. */
export function MultiSelectChips({
	options,
	selected,
	onChange,
	label,
	disabled = false,
	labelOf = (option) => option,
}: Readonly<MultiSelectChipsProps>) {
	function toggle(option: string) {
		if (selected.includes(option)) {
			onChange(selected.filter((s) => s !== option));
		} else {
			onChange([...selected, option]);
		}
	}

	return (
		<fieldset className="min-w-0 border-none p-0">
			{label && <legend className="text-label mb-1.5 text-on-surface-variant">{label}</legend>}
			<div className="flex flex-wrap gap-2">
				{options.map((option) => {
					const picked = selected.includes(option);
					return (
						<button
							key={option}
							type="button"
							onClick={() => toggle(option)}
							disabled={disabled}
							aria-pressed={picked}
							className={choiceClasses(picked, "inline-flex items-center gap-1.5")}
						>
							{picked && <Icon name={ICONS.check} size={18} />}
							{labelOf(option)}
						</button>
					);
				})}
			</div>
		</fieldset>
	);
}
