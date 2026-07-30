import { useCallback } from "react";
import { useNavigate } from "react-router-dom";
import { searchAthletes } from "@/api/client";
import { Button } from "@/components/ui";
import { Typeahead, type TypeaheadItem } from "@/components/ui/Typeahead";
import { t } from "@/i18n";

export function RenewalSearchPage() {
	const navigate = useNavigate();

	const handleSearch = useCallback(async (query: string): Promise<TypeaheadItem[]> => {
		const results = await searchAthletes(query);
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
			<section className="bg-primary py-10 text-center">
				<div className="container">
					<h1 className="font-display text-5xl font-semibold text-white">
						{t("enrollment.pageTitle")}
					</h1>
					<p className="mt-1 text-sm text-white/85">{t("enrollment.season")}</p>
				</div>
			</section>

			<div className="container max-w-2xl py-10">
				<div className="space-y-5">
					<h2 className="font-heading text-2xl font-semibold text-gray-800">
						{t("enrollment.renewal.searchTitle")}
					</h2>
					<p className="text-sm text-text-light">{t("enrollment.renewal.searchSubtitle")}</p>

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
