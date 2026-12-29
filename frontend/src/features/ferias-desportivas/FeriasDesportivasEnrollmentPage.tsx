import { useNavigate } from "react-router";
import {
	fetchAllFeriasDesportivasEditions,
	submitFeriasDesportivasEnrollment,
} from "@/api/feriasDesportivas";
import { EnrollmentSuccess, FormPageHeader, Stepper } from "@/components/form";
import { EditionsLoadState } from "@/features/shared/components/EditionsLoadState";
import { VerifyEmailDialog } from "@/features/shared/components/VerifyEmailDialog";
import { StepChildType } from "@/features/shared/steps/StepChildType";
import { StepParentInfo } from "@/features/shared/steps/StepParentInfo";
import { VerifiedAthleteStep } from "@/features/shared/steps/VerifiedAthleteStep";
import { useCampSignUp } from "@/features/shared/useCampSignUp";
import { useAsync } from "@/hooks/useAsync";
import { usePageMeta } from "@/hooks/usePageMeta";
import { t } from "@/i18n";
import { isFeriasAge } from "./feriasAge";
import { EMPTY_FERIAS_ANSWERS, successMessage, toFeriasRequest } from "./feriasAnswers";
import { StepChildInfo } from "./steps/StepChildInfo";
import { StepDaySelect } from "./steps/StepDaySelect";
import { StepEditionCards } from "./steps/StepEditionCards";
import { StepFeriasSummary } from "./steps/StepFeriasSummary";

export function FeriasDesportivasEnrollmentPage() {
	usePageMeta({ title: t("ferias.pageTitle"), description: t("ferias.pageSubtitle") });
	const navigate = useNavigate();
	const { status, data, reload } = useAsync(fetchAllFeriasDesportivasEditions, []);
	const editions = data ?? [];
	const signUp = useCampSignUp({
		initial: EMPTY_FERIAS_ANSWERS,
		editionLabel: t("components.programSteps.days"),
		withEditionCards: true,
		send: (answers, token) => submitFeriasDesportivasEnrollment(toFeriasRequest(answers), token),
	});
	const { answers, change, next, back } = signUp;
	const edition = editions.find((e) => e.id === answers.editionId);
	// Every later step is about the edition chosen on the first one.
	const step = edition ? signUp.step : "editionCards";

	return (
		<div>
			<FormPageHeader title={t("ferias.pageTitle")} subtitle={t("ferias.pageSubtitle")} />

			<div className="container max-w-2xl py-10">
				{status !== "ready" && <EditionsLoadState status={status} onRetry={reload} />}
				{step !== "success" && editions.some((e) => e.isOpen) && (
					<Stepper steps={signUp.steps} current={step} label={t("ferias.stepperLabel")} />
				)}
				{status === "ready" && step === "editionCards" && (
					<StepEditionCards
						editions={editions}
						onSelect={({ id }) => {
							change({ editionId: id, selectedDays: [] });
							signUp.goTo("childType");
						}}
					/>
				)}
				{edition && (
					<>
						{step === "childType" && (
							<StepChildType onChoose={signUp.chooseChildType} onBack={back} />
						)}
						{step === "athleteSearch" && (
							<VerifiedAthleteStep
								// Told here rather than on submit: the server refuses a child outside the ages.
								refuse={(athlete) =>
									isFeriasAge(athlete.birthDate, edition.startDate)
										? null
										: t("ferias.stepChildInfo.ageOutOfRange")
								}
								onSelect={(athlete) => {
									change({ athleteEducatorChild: athlete.isEducatorChild === true });
									signUp.chooseAthlete(athlete);
								}}
								back={back}
							/>
						)}
						{step === "childInfo" && (
							<StepChildInfo
								value={answers}
								onChange={change}
								edition={edition}
								onUseAthlete={() => signUp.chooseChildType(true)}
								onBack={back}
								onNext={next}
							/>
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
							<StepDaySelect
								edition={edition}
								isAdccaAthlete={answers.isAdccaAthlete}
								selectedDays={answers.selectedDays}
								onChange={(selectedDays) => change({ selectedDays })}
								onBack={back}
								onNext={next}
							/>
						)}
						{step === "summary" && (
							<StepFeriasSummary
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
							<EnrollmentSuccess
								title={t("shared.summary.successTitle")}
								subtitle={successMessage(signUp.result, edition.startDate)}
								onConclude={() => navigate("/")}
							/>
						)}
					</>
				)}
			</div>
		</div>
	);
}
