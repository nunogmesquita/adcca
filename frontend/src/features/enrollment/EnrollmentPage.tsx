import { useNavigate } from "react-router";
import { FormPageHeader } from "@/components/form";
import { VerifyEmailDialog } from "@/features/shared/components/VerifyEmailDialog";
import { useActiveSeason } from "@/hooks/useActiveSeason";
import { useEnrollmentPageState } from "@/hooks/useEnrollmentPageState";
import { usePageMeta } from "@/hooks/usePageMeta";
import { useVerifiedSubmit } from "@/hooks/useVerifiedSubmit";
import { t } from "@/i18n";
import { useForwardPreselection } from "./activityPreselection";
import { buildEnrollmentStepsProps } from "./buildEnrollmentStepsProps";
import { EnrollmentSteps } from "./components/EnrollmentSteps";

export function EnrollmentPage() {
	usePageMeta({ title: t("enrollment.pageTitle") });
	const navigate = useNavigate();
	const forward = useForwardPreselection();
	const { season } = useActiveSeason();
	const { nav, athleteForm, formState } = useEnrollmentPageState({
		storageKey: "enrollment:new",
	});

	const stepsProps = buildEnrollmentStepsProps({
		nav,
		athleteForm,
		formState,
		onAthleteBack: () => navigate(forward("/inscricoes")),
		onConclude: () => navigate("/"),
		// Duplicate failsafe: a confident match sends the parent to the renewal flow, which verifies
		// their email before showing (and prefilling from) the existing record. Athletes already
		// enrolled this season only see an informational dialog, so they never reach this callback.
		onConfirmedMatch: () => navigate("/inscricoes/renovacao"),
	});
	// The parent confirms the form's email with a code right before the sign-up is sent.
	const verified = useVerifiedSubmit(formState.parentEmail, stepsProps.onSubmit);

	return (
		<div>
			<FormPageHeader
				title={t("enrollment.pageTitle")}
				subtitle={season ? t("enrollment.season", { season }) : null}
			/>

			<div className="container max-w-2xl py-10">
				<EnrollmentSteps {...stepsProps} onSubmit={verified.requestSubmit} />
				<VerifyEmailDialog {...verified.dialog} />
			</div>
		</div>
	);
}
