import { useState } from "react";
import type { AthleteSearchResult } from "@/api/client";
import { Button } from "@/components/ui";
import { AthletePicker, activeAthletes } from "@/features/enrollment/components/AthletePicker";
import { ParentVerificationGate } from "@/features/enrollment/components/ParentVerificationGate";
import { t } from "@/i18n";

interface VerifiedAthleteStepProps {
	onSelect: (athlete: AthleteSearchResult) => void;
	onBack?: () => void;
}

/**
 * "Existing ADCCA athlete" step for the public wizards. The parent verifies their email first and
 * then picks from their own athletes, so no athlete data is ever looked up by name in public.
 */
export function VerifiedAthleteStep({ onSelect, onBack }: Readonly<VerifiedAthleteStepProps>) {
	const [athletes, setAthletes] = useState<AthleteSearchResult[] | null>(null);

	function handlePick(id: string) {
		const athlete = athletes?.find((a) => a.id === id);
		if (athlete) onSelect(athlete);
	}

	return (
		<div className="flex flex-col gap-6">
			<header>
				<h2 className="text-headline-lg text-on-surface">{t("athleteSearch.title")}</h2>
				<p className="text-body-md mt-2 text-on-surface-variant">{t("athleteSearch.subtitle")}</p>
			</header>
			{athletes === null ? (
				<ParentVerificationGate onVerified={(_token, list) => setAthletes(activeAthletes(list))} />
			) : (
				<AthletePicker athletes={athletes} onSelect={handlePick} />
			)}
			{onBack && (
				<Button variant="ghost" onClick={onBack} className="self-start">
					{t("common.back")}
				</Button>
			)}
		</div>
	);
}
