import {
	ConsentCheckbox,
	FieldErrorList,
	FieldGroup,
	FormField,
	FormStep,
	NavButtons,
	ReviewPanel,
	type ReviewSection,
} from "@/components/form";
import { Alert } from "@/components/ui";
import { schoolYearLabel } from "@/data/constants";
import { t } from "@/i18n";
import { formatDate } from "@/utils/dateUtils";
import { idDocumentSummary } from "@/utils/idDocuments";
import type { EnrollmentAnswers } from "../enrollmentAnswers";
import { toFieldErrorItems } from "../enrollmentFieldErrors";
import type { EnrollmentStep } from "../enrollmentSteps";
import type { SubmitFailure } from "../useEnrollment";

interface StepSummaryProps {
	answers: EnrollmentAnswers;
	onChange: (change: Partial<EnrollmentAnswers>) => void;
	submitting: boolean;
	/** What the server refused, with a way to fix each field. */
	failure: SubmitFailure | null;
	/** Takes the parent to the step where an answer was given. */
	onEditStep: (step: EnrollmentStep) => void;
	onBack: () => void;
	onSubmit: () => void;
}

export function StepSummary({
	answers,
	onChange,
	submitting,
	failure,
	onEditStep,
	onBack,
	onSubmit,
}: Readonly<StepSummaryProps>) {
	return (
		<FormStep
			title={t("enrollment.stepSummary.title")}
			subtitle={t("enrollment.stepSummary.subtitle")}
		>
			<ReviewPanel
				sections={reviewSections(answers, onEditStep)}
				editLabel={t("components.formField.edit")}
			/>

			<FieldGroup legend={t("enrollment.stepSummary.declarations")}>
				<ConsentCheckbox
					checked={answers.consentCancel}
					onChange={(consentCancel) => onChange({ consentCancel })}
				>
					{t("enrollment.stepSummary.consentCancel")}
				</ConsentCheckbox>
				<ConsentCheckbox
					checked={answers.consentData}
					onChange={(consentData) => onChange({ consentData })}
				>
					{t("enrollment.stepSummary.consentData")}
				</ConsentCheckbox>
				<ConsentCheckbox
					checked={answers.consentImage}
					onChange={(consentImage) => onChange({ consentImage })}
					optional
				>
					{t("enrollment.stepSummary.consentImage")}
				</ConsentCheckbox>
			</FieldGroup>

			<FormField
				label={t("enrollment.stepSummary.observations")}
				optional
				hint={t("enrollment.stepSummary.observationsHint")}
			>
				{(control) => (
					<textarea
						maxLength={2000}
						{...control}
						value={answers.observations}
						onChange={(e) => onChange({ observations: e.target.value })}
						rows={3}
						className="form-input resize-y"
					/>
				)}
			</FormField>

			{failure && (
				<Alert>
					{failure.message}
					<FieldErrorList items={toFieldErrorItems(failure.fieldErrors, onEditStep)} />
				</Alert>
			)}

			<NavButtons
				onBack={onBack}
				onNext={onSubmit}
				canProceed={answers.consentCancel && answers.consentData}
				nextLabel={t("enrollment.stepSummary.submitBtn")}
				loading={submitting}
				loadingText={t("enrollment.stepSummary.submitting")}
			/>
		</FormStep>
	);
}

/** The answers to check before submitting, each group with a way back to its step. */
function reviewSections(
	{ athlete, parent, selections }: EnrollmentAnswers,
	onEditStep: (step: EnrollmentStep) => void,
): ReviewSection[] {
	return [
		{
			title: t("enrollment.steps.activities"),
			onEdit: () => onEditStep("activities"),
			rows: [
				{
					label: t("enrollment.stepAthlete.birthDate"),
					value: athlete.birthDate ? formatDate(athlete.birthDate) : null,
				},
				{
					label: t("enrollment.stepAthlete.schoolYear"),
					value: athlete.schoolYear ? schoolYearLabel(athlete.schoolYear) : null,
				},
				...selections.map((s, i) => ({
					label: t("enrollment.stepSummary.activityN", { n: i + 1 }),
					value: `${s.sport} · ${s.level}`,
				})),
			],
		},
		{
			title: t("enrollment.steps.athlete"),
			onEdit: () => onEditStep("athlete"),
			rows: [
				{ label: t("enrollment.stepAthlete.fullName"), value: athlete.name },
				{
					label: t("components.idDocument.typeLabel"),
					value: idDocumentSummary(athlete.idDocumentType, athlete.cc),
				},
			],
		},
		{
			title: t("enrollment.steps.parent"),
			onEdit: () => onEditStep("parent"),
			rows: [
				{ label: t("enrollment.stepParent.fullName"), value: parent.name },
				{ label: t("enrollment.stepParent.email"), value: parent.email },
				{ label: t("enrollment.stepParent.phone"), value: parent.phone },
				{
					label: t("components.idDocument.typeLabel"),
					value: idDocumentSummary(parent.idDocumentType, parent.cc),
				},
			],
		},
	];
}
