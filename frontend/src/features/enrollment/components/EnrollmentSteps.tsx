import type { ActivityGroupResponse } from "@/api/client";
import { Stepper } from "@/components/form";
import { pt } from "@/i18n";
import { idDocumentOnFile } from "@/utils/idDocuments";
import { usePreselectedActivity } from "../activityPreselection";
import { ENROLLMENT_STEPS } from "../enrollmentSteps";
import { StepActivities } from "../steps/StepActivities";
import { StepAthlete } from "../steps/StepAthlete";
import { StepExtra } from "../steps/StepExtra";
import { StepParent } from "../steps/StepParent";
import { StepSummary } from "../steps/StepSummary";
import { StepUploads } from "../steps/StepUploads";
import type { Enrollment } from "../useEnrollment";

const STEPS = ENROLLMENT_STEPS.map((key) => ({ key, label: pt.enrollment.steps[key] }));

interface EnrollmentStepsProps {
	readonly enrollment: Enrollment;
	readonly activities: ActivityGroupResponse[];
	readonly activitiesLoading: boolean;
	/** Voltar on the first step. */
	readonly onLeave: () => void;
	readonly onSubmit: () => void;
	readonly onConclude: () => void;
	/** The child typed is already on file and the parent goes on with that record. */
	readonly onConfirmedMatch?: () => void;
}

/** The season's sign-up, step by step: the same for a new child and for a renewal. */
export function EnrollmentSteps({
	enrollment,
	activities,
	activitiesLoading,
	onLeave,
	onSubmit,
	onConclude,
	onConfirmedMatch,
}: EnrollmentStepsProps) {
	const preselect = usePreselectedActivity();
	const { answers, change, changeAthlete, changeParent, step, next, back, result, renewal } =
		enrollment;

	return (
		<>
			<Stepper
				steps={STEPS}
				current={step}
				maxReachedIdx={enrollment.furthestStep}
				onStepClick={enrollment.goTo}
				label={pt.enrollment.stepperLabel}
			/>

			{step === "activities" && (
				<StepActivities
					activities={activities}
					loading={activitiesLoading}
					athlete={answers.athlete}
					onAgeChange={changeAthlete}
					selections={answers.selections}
					setSelections={(selections) => change({ selections })}
					preselect={preselect}
					onBack={onLeave}
					onNext={next}
				/>
			)}
			{step === "athlete" && (
				<StepAthlete
					value={answers.athlete}
					onChange={changeAthlete}
					documentOnFile={idDocumentOnFile(renewal)}
					onBack={back}
					onNext={next}
					onConfirmedMatch={onConfirmedMatch}
				/>
			)}
			{step === "extra" && (
				<StepExtra answers={answers} onChange={change} onBack={back} onNext={next} />
			)}
			{step === "parent" && (
				<StepParent
					value={answers.parent}
					onChange={changeParent}
					documentOnFile={idDocumentOnFile(renewal?.parent)}
					onBack={back}
					onNext={next}
				/>
			)}
			{step === "summary" && (
				<StepSummary
					answers={answers}
					onChange={change}
					submitting={enrollment.submitting}
					failure={enrollment.failure}
					onEditStep={enrollment.goTo}
					onBack={back}
					onSubmit={onSubmit}
				/>
			)}
			{step === "uploads" && result && (
				<StepUploads
					athlete={answers.athlete}
					result={result}
					existingDocuments={renewal?.documents}
					onConclude={onConclude}
				/>
			)}
		</>
	);
}
