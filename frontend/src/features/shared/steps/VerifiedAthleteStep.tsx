import { useState } from "react";
import type { AthleteSearchResult } from "@/api/client";
import { AthletePicker } from "@/features/enrollment/components/AthletePicker";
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
		<div className="space-y-5">
			<h2 className="font-heading text-2xl font-semibold text-on-surface">
				{t("athleteSearch.title")}
			</h2>
			<p className="text-sm text-text-light">{t("athleteSearch.subtitle")}</p>
			{athletes === null ? (
				<ParentVerificationGate onVerified={(_token, list) => setAthletes(list)} />
			) : (
				<AthletePicker athletes={athletes} onSelect={handlePick} />
			)}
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
