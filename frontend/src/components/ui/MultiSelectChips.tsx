interface MultiSelectChipsProps {
	options: string[];
	selected: string[];
	onChange: (selected: string[]) => void;
	label?: string;
	disabled?: boolean;
	/** What a chip reads, when the option is a code. */
	labelOf?: (option: string) => string;
}

export function MultiSelectChips({
	options,
	selected,
	onChange,
	label,
	disabled = false,
	labelOf = (option) => option,
}: Readonly<MultiSelectChipsProps>) {
	function toggle(option: string) {
		if (disabled) return;
		if (selected.includes(option)) {
			onChange(selected.filter((s) => s !== option));
		} else {
			onChange([...selected, option]);
		}
	}

	return (
		<fieldset className="space-y-1.5 border-none p-0 m-0">
			{label && <legend className="text-xs font-medium text-text-light mb-1.5">{label}</legend>}
			<div className="flex flex-wrap gap-1.5">
				{options.map((option) => {
					const isSelected = selected.includes(option);
					return (
						<button
							key={option}
							type="button"
							onClick={() => toggle(option)}
							disabled={disabled}
							aria-pressed={isSelected}
							className={`rounded-full border px-2.5 py-1 text-xs font-medium transition cursor-pointer pointer-coarse:min-h-11 pointer-coarse:px-3.5 disabled:cursor-not-allowed disabled:opacity-50 ${
								isSelected
									? "border-primary bg-primary/10 text-primary"
									: "border-border bg-surface text-text-muted hover:border-primary/50"
							}`}
						>
							{labelOf(option)}
						</button>
					);
				})}
			</div>
		</fieldset>
	);
}
