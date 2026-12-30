import { useNavigate } from "react-router";
import { VerifiedAthleteStep } from "@/features/shared/steps/VerifiedAthleteStep";
import { useActiveSeason } from "@/hooks/useActiveSeason";
import { t } from "@/i18n";
import { useForwardPreselection } from "./activityPreselection";
import { EnrollmentPageFrame } from "./components/EnrollmentPageFrame";

export function RenewalSearchPage() {
	const navigate = useNavigate();
	const forward = useForwardPreselection();
	const { season } = useActiveSeason();

	return (
		<EnrollmentPageFrame>
			<VerifiedAthleteStep
				title={t("enrollment.renewal.searchTitle")}
				subtitle={t("enrollment.renewal.searchSubtitle", { season: season ?? "" })}
				withArchived
				onSelect={(athlete) => navigate(forward(`/inscricoes/renovacao/${athlete.id}`))}
				back={forward("/inscricoes")}
			/>
		</EnrollmentPageFrame>
	);
}
