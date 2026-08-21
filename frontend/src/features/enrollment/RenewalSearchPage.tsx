import { useCallback } from "react";
import { useNavigate } from "react-router";
import { searchAthletes } from "@/api/client";
import { Button, PageHero } from "@/components/ui";
import { Typeahead, type TypeaheadItem } from "@/components/ui/Typeahead";
import { useActiveSeason } from "@/hooks/useActiveSeason";
import { t } from "@/i18n";

export function RenewalSearchPage() {
	const navigate = useNavigate();
	const { season } = useActiveSeason();

	const handleSearch = useCallback(async (query: string): Promise<TypeaheadItem[]> => {
		const results = await searchAthletes(query, "RENEWAL");
		return results.map((a) => ({
			id: a.id,
			label: a.name,
			sublabel: new Date(a.birthDate).toLocaleDateString("pt-PT"),
		}));
	}, []);

	function handleSelect(item: TypeaheadItem) {
		navigate(`/inscricoes/renovacao/${item.id}`);
	}

	return (
		<div>
			<PageHero
				image="/images/adcca/adcca10.jpg"
				title={t("enrollment.pageTitle")}
				subtitle={t("enrollment.season", { season: season ?? "" })}
			/>

			<div className="container max-w-2xl py-10">
				<div className="space-y-5">
					<h2 className="font-heading text-2xl font-semibold text-gray-800">
						{t("enrollment.renewal.searchTitle")}
					</h2>
					<p className="text-sm text-text-light">
						{t("enrollment.renewal.searchSubtitle", { season: season ?? "" })}
					</p>

					<Typeahead
						placeholder={t("enrollment.renewal.searchPlaceholder")}
						onSearch={handleSearch}
						onSelect={handleSelect}
						noResultsText={t("enrollment.renewal.noResults")}
						loadingText={t("enrollment.renewal.loading")}
						minChars={3}
					/>

					<div className="pt-4">
						<Button variant="ghost" onClick={() => navigate("/inscricoes")}>
							{t("common.back")}
						</Button>
					</div>
				</div>
			</div>
		</div>
	);
}
