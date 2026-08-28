import { useCallback } from "react";
import { type AthleteSearchResult, searchAthletes } from "@/api/client";
import { Typeahead, type TypeaheadItem } from "@/components/ui/Typeahead";
import { t } from "@/i18n";

interface AthleteSearchStepProps {
	title?: string;
	subtitle?: string;
	onSelect: (athlete: AthleteSearchResult) => void;
	onBack?: () => void;
}

export function AthleteSearchStep({
	title = t("athleteSearch.title"),
	subtitle = t("athleteSearch.subtitle"),
	onSelect,
	onBack,
}: Readonly<AthleteSearchStepProps>) {
	const handleSearch = useCallback(async (query: string): Promise<TypeaheadItem[]> => {
		const results = await searchAthletes(query);
		return results.map((a) => ({
			id: a.id,
			label: a.name,
			sublabel: new Date(a.birthDate).toLocaleDateString("pt-PT"),
			data: a,
		}));
	}, []);

	function handleSelect(item: TypeaheadItem) {
		const athlete = item.data as AthleteSearchResult;
		onSelect(athlete);
	}

	return (
		<div className="space-y-5">
			<h2 className="font-heading text-2xl font-semibold text-on-surface">{title}</h2>
			<p className="text-sm text-text-light">{subtitle}</p>
			<Typeahead
				placeholder={t("athleteSearch.placeholder")}
				onSearch={handleSearch}
				onSelect={handleSelect}
				noResultsText={t("athleteSearch.noResults")}
				loadingText={t("athleteSearch.loading")}
				minChars={3}
			/>
			{onBack && (
				<div className="pt-4">
					<button
						type="button"
						onClick={onBack}
						className="text-sm font-medium text-text-light hover:text-text cursor-pointer"
					>
						{t("common.back")}
					</button>
				</div>
			)}
		</div>
	);
}
