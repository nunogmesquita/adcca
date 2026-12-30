import { useState } from "react";
import type { AthleteSearchResult } from "@/api/client";
import { FormStep } from "@/components/form";
import { Alert, BackButton } from "@/components/ui";
import { AthletePicker, activeAthletes } from "@/features/enrollment/components/AthletePicker";
import { ParentVerificationGate } from "@/features/enrollment/components/ParentVerificationGate";
import { t } from "@/i18n";

interface VerifiedAthleteStepProps {
	readonly title?: string;
	readonly subtitle?: string;
	/** Also offer archived athletes: only a renewal brings them back. */
	readonly withArchived?: boolean;
	readonly onSelect: (athlete: AthleteSearchResult) => void;
	/** Where Voltar goes: a page, or a step back in the form. */
	readonly back: string | (() => void);
	/** Why an athlete can't go on (e.g. outside the program's ages); null when they can. */
	readonly refuse?: (athlete: AthleteSearchResult) => string | null;
}

/**
 * Where a parent finds one of their athletes. They verify their email first and then pick from
 * their own, so no athlete data is ever looked up by name in public.
 */
export function VerifiedAthleteStep({
	title = t("athleteSearch.title"),
	subtitle = t("athleteSearch.subtitle"),
	withArchived = false,
	onSelect,
	back,
	refuse,
}: VerifiedAthleteStepProps) {
	const [athletes, setAthletes] = useState<AthleteSearchResult[] | null>(null);
	const [refusal, setRefusal] = useState<string | null>(null);

	function select(athlete: AthleteSearchResult) {
		const reason = refuse?.(athlete) ?? null;
		setRefusal(reason);
		if (reason === null) onSelect(athlete);
	}

	return (
		<FormStep title={title} subtitle={subtitle}>
			{athletes === null ? (
				<ParentVerificationGate
					onVerified={(all) => setAthletes(withArchived ? all : activeAthletes(all))}
				/>
			) : (
				<AthletePicker
					athletes={athletes}
					onSelect={select}
					onChangeEmail={() => setAthletes(null)}
				/>
			)}
			{refusal && <Alert>{refusal}</Alert>}
			{typeof back === "string" ? <BackButton to={back} /> : <BackButton onClick={back} />}
		</FormStep>
	);
}
