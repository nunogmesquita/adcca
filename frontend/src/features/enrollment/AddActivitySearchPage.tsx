import { useState } from "react";
import { useNavigate } from "react-router";
import type { AthleteSearchResult } from "@/api/client";
import { Button, PageHero } from "@/components/ui";
import { useActiveSeason } from "@/hooks/useActiveSeason";
import { t } from "@/i18n";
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

function AthletePicker({
	athletes,
	onSelect,
}: Readonly<{ athletes: AthleteSearchResult[]; onSelect: (id: string) => void }>) {
	if (athletes.length === 0) {
		return <p className="text-sm text-text-light">{t("enrollment.verification.noAthletes")}</p>;
	}
	return (
		<ul className="space-y-2">
			{athletes.map((a) => (
				<li key={a.id}>
					<button
						type="button"
						onClick={() => onSelect(a.id)}
						className="flex w-full items-center justify-between rounded-lg border border-border px-4 py-3 text-left hover:bg-bg-light"
					>
						<span className="font-medium text-on-surface">{a.name}</span>
						<span className="text-sm text-text-light">
							{new Date(a.birthDate).toLocaleDateString("pt-PT")}
						</span>
					</button>
				</li>
			))}
		</ul>
	);
}
