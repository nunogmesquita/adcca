import type { Season } from "../../../api/admin";

interface SeasonSelectorProps {
	seasons: Season[];
	selected: string;
	onSelect: (season: string) => void;
}

export function SeasonSelector({ seasons, selected, onSelect }: SeasonSelectorProps) {
	const activeSeason = seasons.find((s) => s.active);

	return (
		<div className="mt-4 flex items-center gap-3 rounded-lg border border-border bg-white p-3">
			<label className="text-xs font-medium text-text-light" htmlFor="season-select">
				Época:
			</label>
			<select
				id="season-select"
				value={selected}
				onChange={(e) => onSelect(e.target.value)}
				className="rounded border border-border px-2 py-1 text-sm"
			>
				{seasons.map((s) => (
					<option key={s.id} value={s.name}>
						{s.name} {s.active ? "(ativa)" : ""}
					</option>
				))}
			</select>

			{activeSeason && (
				<span className="ml-auto text-xs text-text-light">
					Época ativa: <strong className="text-gray-800">{activeSeason.name}</strong>
				</span>
			)}
		</div>
	);
}
