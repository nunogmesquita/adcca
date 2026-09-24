import { useNavigate } from "react-router";
import { PageHero } from "@/components/ui";
import { useActiveSeason } from "@/hooks/useActiveSeason";
import { useEnrollmentPageState } from "@/hooks/useEnrollmentPageState";
import { t } from "@/i18n";
import { buildEnrollmentStepsProps } from "./buildEnrollmentStepsProps";
import { EnrollmentSteps } from "./components/EnrollmentSteps";

export function EnrollmentPage() {
	const navigate = useNavigate();
	const { season } = useActiveSeason();
	const { nav, athleteForm, formState } = useEnrollmentPageState({
		storageKey: "enrollment:new",
	});

	const { showHoopiDialog, setShowHoopiDialog, setStep } = nav;

	function handleAthleteNext() {
		if (formState.isHoopiEligible && !showHoopiDialog) {
			setShowHoopiDialog(true);
		} else {
			setShowHoopiDialog(false);
			setStep("activities");
		}
	}

	const stepsProps = buildEnrollmentStepsProps({
		nav,
		athleteForm,
		formState,
		onAthleteBack: () => navigate("/inscricoes"),
		onConclude: () => navigate("/"),
		handleAthleteNext,
		// Duplicate failsafe: a confident match reuses the existing record via the renewal flow
		// (which prefills from the server record — server data wins). Athletes already enrolled
		// this season only see an informational dialog, so they never reach this callback.
		onConfirmedMatch: (match) => {
			if (match.athleteId) {
				navigate(`/inscricoes/renovacao/${match.athleteId}`);
			}
		},
	});

	return (
		<div>
			<PageHero
				image="/images/adcca/adcca10.jpg"
				title={t("enrollment.pageTitle")}
				subtitle={t("enrollment.season", { season: season ?? "" })}
			/>

			<div className="container max-w-2xl py-10">
				<EnrollmentSteps {...stepsProps} />
			</div>
		</div>
	);
}
