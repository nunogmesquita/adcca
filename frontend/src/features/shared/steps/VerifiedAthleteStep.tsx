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
	/** Why the athlete just picked can't go on (e.g. outside the program's ages). */
	readonly error?: string | null;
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
	error,
}: VerifiedAthleteStepProps) {
	const [athletes, setAthletes] = useState<AthleteSearchResult[] | null>(null);

	return (
		<FormStep title={title} subtitle={subtitle}>
			{athletes === null ? (
				<ParentVerificationGate
					onVerified={(all) => setAthletes(withArchived ? all : activeAthletes(all))}
				/>
			) : (
				<AthletePicker
					athletes={athletes}
					onSelect={onSelect}
					onChangeEmail={() => setAthletes(null)}
				/>
			)}
			{error && <Alert>{error}</Alert>}
			{typeof back === "string" ? <BackButton to={back} /> : <BackButton onClick={back} />}
		</FormStep>
	);
}
