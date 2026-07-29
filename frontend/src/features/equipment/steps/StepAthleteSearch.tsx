import { useState } from "react";
import { equipmentTexts as t } from "../equipment.texts";

interface AthleteResult {
	id: string;
	name: string;
	birthDate: string;
}

interface StepAthleteSearchProps {
	onSelect: (athlete: AthleteResult) => void;
	searchAthletes: (name: string) => Promise<AthleteResult[]>;
}

export function StepAthleteSearch({ onSelect, searchAthletes }: Readonly<StepAthleteSearchProps>) {
	const [query, setQuery] = useState("");
	const [results, setResults] = useState<AthleteResult[]>([]);
	const [searching, setSearching] = useState(false);
	const [searched, setSearched] = useState(false);

	async function handleSearch() {
		if (query.trim().length < 2) return;
		setSearching(true);
		setSearched(false);
		try {
			const data = await searchAthletes(query.trim());
			setResults(data);
		} catch {
			setResults([]);
		} finally {
			setSearching(false);
			setSearched(true);
		}
	}

	return (
		<div className="space-y-5">
			<h2 className="font-heading text-2xl font-semibold text-gray-800">{t.stepSearch.title}</h2>
			<p className="text-sm text-text-light">{t.stepSearch.subtitle}</p>

			<div className="flex gap-2">
				<input
					type="text"
					value={query}
					onChange={(e) => setQuery(e.target.value)}
					onKeyDown={(e) => e.key === "Enter" && handleSearch()}
					placeholder={t.stepSearch.placeholder}
					className="flex-1 rounded border border-border bg-white px-3 py-2 text-sm focus:border-primary focus:outline-none"
				/>
				<button
					type="button"
					onClick={handleSearch}
					disabled={query.trim().length < 2 || searching}
					className="rounded-lg bg-primary px-4 py-2 text-sm font-semibold text-white disabled:opacity-40 cursor-pointer"
				>
					{searching ? t.stepSearch.searching : "Procurar"}
				</button>
			</div>

			{searched && results.length === 0 && (
				<p className="text-sm text-text-light">{t.stepSearch.noResults}</p>
			)}

			{results.length > 0 && (
				<div className="space-y-2">
					{results.map((athlete) => (
						<div
							key={athlete.id}
							className="flex items-center justify-between rounded-lg border border-border p-3"
						>
							<div>
								<span className="text-sm font-medium text-gray-800">{athlete.name}</span>
								<span className="ml-2 text-xs text-text-light">{athlete.birthDate}</span>
							</div>
							<button
								type="button"
								onClick={() => onSelect(athlete)}
								className="rounded bg-primary px-3 py-1 text-xs font-semibold text-white cursor-pointer"
							>
								{t.stepSearch.selectButton}
							</button>
						</div>
					))}
				</div>
			)}
		</div>
	);
}
