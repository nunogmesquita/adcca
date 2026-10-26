interface SportChipsProps {
	/** Every sport the admin can choose, as the server names them. */
	sports: string[];
	selected: string[];
	onToggle: (sport: string) => void;
	disabled?: boolean;
}

/** Toggle chips for picking several sports; each chip is a pressed/unpressed button. */
export function SportChips({ sports, selected, onToggle, disabled }: Readonly<SportChipsProps>) {
	return (
		<div className="flex flex-wrap gap-2">
			{sports.map((sport) => {
				const on = selected.includes(sport);
				return (
					<button
						key={sport}
						type="button"
						aria-pressed={on}
						disabled={disabled}
						onClick={() => onToggle(sport)}
						className={`rounded-full border px-3 py-1 text-xs font-medium cursor-pointer transition disabled:cursor-not-allowed disabled:opacity-60 ${
							on
								? "border-primary bg-primary/10 text-primary"
								: "border-border text-text-light hover:bg-bg-light"
						}`}
					>
						{sport}
					</button>
				);
			})}
		</div>
	);
}
