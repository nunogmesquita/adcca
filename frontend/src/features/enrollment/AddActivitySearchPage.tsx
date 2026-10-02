import { useState } from "react";
import { useNavigate } from "react-router";
import type { AthleteSearchResult } from "@/api/client";
import { Button, PageHero } from "@/components/ui";
import { useActiveSeason } from "@/hooks/useActiveSeason";
import { t } from "@/i18n";
import { AthletePicker } from "./components/AthletePicker";
import { ParentVerificationGate } from "./components/ParentVerificationGate";

export function AddActivitySearchPage() {
	const navigate = useNavigate();
	const { season } = useActiveSeason();
	const [athletes, setAthletes] = useState<AthleteSearchResult[] | null>(null);

	function handleSelect(id: string) {
		navigate(`/inscricoes/adicionar/${id}`);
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
						{t("enrollment.addActivity.searchTitle")}
					</h2>
					<p className="text-sm text-text-light">
						{t("enrollment.addActivity.searchSubtitle", { season: season ?? "" })}
					</p>

					{athletes === null ? (
						<ParentVerificationGate onVerified={(_token, list) => setAthletes(list)} />
					) : (
						<AthletePicker athletes={athletes} onSelect={handleSelect} />
					)}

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
