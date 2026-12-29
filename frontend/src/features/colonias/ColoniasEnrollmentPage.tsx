import { useNavigate } from "react-router";
import { fetchOpenColoniasEditions, submitColoniasEnrollment } from "@/api/colonias";
import { EnrollmentSuccess, FormPageHeader, Stepper } from "@/components/form";
import { ProgramEnrollment } from "@/features/programs/ProgramEnrollment";
import { EditionsLoadState } from "@/features/shared/components/EditionsLoadState";
import { VerifyEmailDialog } from "@/features/shared/components/VerifyEmailDialog";
import { StepChildType } from "@/features/shared/steps/StepChildType";
import { StepParentInfo } from "@/features/shared/steps/StepParentInfo";
import { VerifiedAthleteStep } from "@/features/shared/steps/VerifiedAthleteStep";
import { useCampSignUp } from "@/features/shared/useCampSignUp";
import { useAsync } from "@/hooks/useAsync";
import { usePageMeta } from "@/hooks/usePageMeta";
import { t } from "@/i18n";
import { EMPTY_COLONIAS_ANSWERS, successCopy, toColoniasRequest } from "./coloniasAnswers";
import { StepChildInfo } from "./steps/StepChildInfo";
import { StepColoniasSummary } from "./steps/StepColoniasSummary";
import { StepEditionSelect } from "./steps/StepEditionSelect";

export function ColoniasEnrollmentPage() {
	usePageMeta({ title: t("colonias.pageTitle"), description: t("colonias.pageSubtitle") });
	const navigate = useNavigate();
	const { status, data, reload } = useAsync(fetchOpenColoniasEditions, []);
	const editions = data ?? [];
	const signUp = useCampSignUp({
		initial: EMPTY_COLONIAS_ANSWERS,
		editionLabel: t("components.programSteps.week"),
		send: (answers, token) => submitColoniasEnrollment(toColoniasRequest(answers), token),
	});
	const { answers, change, step, next, back } = signUp;
	const edition = editions.find((e) => e.id === answers.editionId);

	return (
		<div>
			<FormPageHeader title={t("colonias.pageTitle")} subtitle={t("colonias.pageSubtitle")} />

			<div className="container max-w-2xl py-10">
				{status !== "ready" && <EditionsLoadState status={status} onRetry={reload} />}
				{status === "ready" && editions.length === 0 && (
					<ProgramEnrollment
						open={false}
						bare
						enrollTo="/inscricoes/colonias"
						backTo="/inscricoes"
						closedTitle={t("pages.colonias.ctaClosedTitle")}
						closedDescription={t("pages.colonias.ctaClosedDescription")}
						whatsAppMessage={t("pages.colonias.whatsAppMessage")}
					/>
				)}
				{editions.length > 0 && (
					<>
						{step !== "success" && (
							<Stepper steps={signUp.steps} current={step} label={t("colonias.stepperLabel")} />
						)}
						{step === "childType" && (
							<StepChildType
								onChoose={signUp.chooseChildType}
								onBack={() => navigate("/inscricoes")}
							/>
						)}
						{step === "athleteSearch" && (
							<VerifiedAthleteStep onSelect={signUp.chooseAthlete} back={back} />
						)}
						{step === "childInfo" && (
							<StepChildInfo value={answers} onChange={change} onBack={back} onNext={next} />
						)}
						{step === "parent" && (
							<StepParentInfo
								value={answers.parent}
								onChange={signUp.changeParent}
								onBack={back}
								onNext={next}
							/>
						)}
						{step === "edition" && (
							<StepEditionSelect
								editions={editions}
								selected={answers.editionId}
								onSelect={(editionId) => change({ editionId })}
								onBack={back}
								onNext={next}
							/>
						)}
						{step === "summary" && edition && (
							<StepColoniasSummary
								answers={answers}
								onChange={change}
								edition={edition}
								submitting={signUp.submitting}
								error={signUp.error}
								onBack={back}
								onSubmit={signUp.submit}
							/>
						)}
						<VerifyEmailDialog {...signUp.emailCheck} />
						{step === "success" && (
							<EnrollmentSuccess {...successCopy(signUp.result)} onConclude={() => navigate("/")} />
						)}
					</>
				)}
			</div>
		</div>
	);
}
