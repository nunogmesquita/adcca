import { useCallback } from "react";
import { type AthleteSearchResult, searchAthletes } from "@/api/client";
import { Typeahead, type TypeaheadItem } from "@/components/ui/Typeahead";

interface AthleteSearchStepProps {
	title?: string;
	subtitle?: string;
	onSelect: (athlete: AthleteSearchResult) => void;
}

export function AthleteSearchStep({
	title = "Procurar atleta",
	subtitle = "Introduza o nome do atleta inscrito na ADCCA",
	onSelect,
}: Readonly<AthleteSearchStepProps>) {
	const handleSearch = useCallback(async (query: string): Promise<TypeaheadItem[]> => {
		const results = await searchAthletes(query);
		return results.map((a) => ({
			id: a.id,
			label: a.name,
			sublabel: new Date(a.birthDate).toLocaleDateString("pt-PT"),
		}));
	}, []);

	function handleSelect(item: TypeaheadItem) {
		onSelect({ id: item.id, name: item.label, birthDate: item.sublabel ?? "" });
	}

	return (
		<div className="space-y-5">
			<h2 className="font-heading text-2xl font-semibold text-gray-800">{title}</h2>
			<p className="text-sm text-text-light">{subtitle}</p>
			<Typeahead
				placeholder="Nome do atleta..."
				onSearch={handleSearch}
				onSelect={handleSelect}
				noResultsText="Nenhum atleta encontrado"
				loadingText="A procurar..."
				minChars={3}
			/>
		</div>
	);
}
