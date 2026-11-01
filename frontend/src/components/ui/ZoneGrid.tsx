const COLUMNS = 4;
const ZONES = 12;

interface ZoneGridProps {
	/** Names the grid for screen readers. */
	readonly label: string;
	/** Zones marked as chosen. */
	readonly selected?: readonly number[];
	/** Left out, the grid only shows. */
	readonly onPick?: (zone: number) => void;
	/** How many things happened in each zone, first zone first: shades the map. */
	readonly counts?: readonly number[];
}

/** The court in 12 zones, attacking left to right, to tap or to read as a map. */
export function ZoneGrid({ label, selected = [], onPick, counts }: ZoneGridProps) {
	const most = Math.max(1, ...(counts ?? []));
	return (
		<fieldset
			className="relative m-0 grid aspect-[2/1] w-full gap-0.5 border-0 bg-navy p-0.5"
			style={{ gridTemplateColumns: `repeat(${COLUMNS}, minmax(0, 1fr))` }}
		>
			<legend className="sr-only">{label}</legend>
			{Array.from({ length: ZONES }, (_, index) => {
				const zone = index + 1;
				const count = counts?.[index] ?? 0;
				const chosen = selected.includes(zone);
				const shade = counts ? { opacity: 0.15 + 0.85 * (count / most) } : undefined;
				const body = (
					<>
						{counts && (
							<span aria-hidden="true" className="absolute inset-0 bg-secondary" style={shade} />
						)}
						<span className="relative">{counts ? count : zone}</span>
					</>
				);
				const className = `relative flex items-center justify-center overflow-hidden text-lg font-bold tabular-nums ${
					chosen ? "bg-secondary text-navy" : "bg-surface text-on-surface"
				}`;
				return onPick ? (
					<button
						key={zone}
						type="button"
						aria-label={`Zona ${zone}`}
						aria-pressed={chosen}
						onClick={() => onPick(zone)}
						className={`${className} cursor-pointer`}
					>
						{body}
					</button>
				) : (
					<div key={zone} className={className} title={`Zona ${zone}: ${count}`}>
						{body}
					</div>
				);
			})}
		</fieldset>
	);
}
