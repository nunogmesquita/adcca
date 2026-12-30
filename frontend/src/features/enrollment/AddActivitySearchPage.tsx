import { useNavigate } from "react-router";
import { VerifiedAthleteStep } from "@/features/shared/steps/VerifiedAthleteStep";
import { useActiveSeason } from "@/hooks/useActiveSeason";
import { t } from "@/i18n";
import { useForwardPreselection } from "./activityPreselection";
import { EnrollmentPageFrame } from "./components/EnrollmentPageFrame";

export function AddActivitySearchPage() {
	const navigate = useNavigate();
	const forward = useForwardPreselection();
	const { season } = useActiveSeason();

	return (
		<EnrollmentPageFrame>
			<VerifiedAthleteStep
				title={t("enrollment.addActivity.searchTitle")}
				subtitle={t("enrollment.addActivity.searchSubtitle", { season: season ?? "" })}
				onSelect={(athlete) => navigate(forward(`/inscricoes/adicionar/${athlete.id}`))}
				back={forward("/inscricoes")}
			/>
		</EnrollmentPageFrame>
	);
}
