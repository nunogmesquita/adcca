import { useState } from "react";
import { useNavigate } from "react-router";
import type { AthleteSearchResult } from "@/api/client";
import { FormPageHeader } from "@/components/form";
import { BackButton } from "@/components/ui";
import { useActiveSeason } from "@/hooks/useActiveSeason";
import { usePageMeta } from "@/hooks/usePageMeta";
import { t } from "@/i18n";
import { useForwardPreselection } from "./activityPreselection";
import { AthletePicker, activeAthletes } from "./components/AthletePicker";
import { ParentVerificationGate } from "./components/ParentVerificationGate";

export function AddActivitySearchPage() {
	usePageMeta({ title: t("enrollment.pageTitle") });
	const navigate = useNavigate();
	const forward = useForwardPreselection();
	const { season } = useActiveSeason();
	const [athletes, setAthletes] = useState<AthleteSearchResult[] | null>(null);

	function handleSelect(id: string) {
		navigate(forward(`/inscricoes/adicionar/${id}`));
	}

	return (
		<div>
			<FormPageHeader
				title={t("enrollment.pageTitle")}
				subtitle={season ? t("enrollment.season", { season }) : null}
			/>

			<div className="container max-w-2xl py-10">
				<div className="space-y-5">
					<h2 className="text-headline-lg text-on-surface">
						{t("enrollment.addActivity.searchTitle")}
					</h2>
					<p className="text-body-md text-on-surface-variant">
						{t("enrollment.addActivity.searchSubtitle", { season: season ?? "" })}
					</p>

					{athletes === null ? (
						<ParentVerificationGate
							onVerified={(_token, list) => setAthletes(activeAthletes(list))}
						/>
					) : (
						<AthletePicker
							athletes={athletes}
							onSelect={handleSelect}
							onChangeEmail={() => setAthletes(null)}
						/>
					)}
					<BackButton to={forward("/inscricoes")} />
				</div>
			</div>
		</div>
	);
}
