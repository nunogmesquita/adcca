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
		// Duplicate failsafe: a confident match sends the parent to the renewal flow, which verifies
		// their email before showing (and prefilling from) the existing record. Athletes already
		// enrolled this season only see an informational dialog, so they never reach this callback.
		onConfirmedMatch: () => navigate("/inscricoes/renovacao"),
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
