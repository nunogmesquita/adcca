import type {
	ActivityGroupResponse,
	AthleteMatchResponse,
	DocumentSummary,
	EnrollmentOutcome,
} from "@/api/client";
import { Stepper } from "@/components/form";
import { schoolYearLabel } from "@/data/constants";
import { pt, t } from "@/i18n";
import { formatDate } from "@/utils/dateUtils";
import { type IdDocumentType, type IdDocumentValue, idDocumentSummary } from "@/utils/idDocuments";
import { usePreselectedActivity } from "../activityPreselection";
import { NAVIGABLE_STEPS, type NavigableStep } from "../enrollment.navigation";
import { StepActivities } from "../steps/StepActivities";
import { StepAthlete } from "../steps/StepAthlete";
import { StepExtra } from "../steps/StepExtra";
import { StepParent } from "../steps/StepParent";
import { StepSummary } from "../steps/StepSummary";
import { StepUploads } from "../steps/StepUploads";

const STEPS = NAVIGABLE_STEPS.map((key) => ({ key, label: pt.enrollment.steps[key] }));

interface Props {
	step: NavigableStep;
	maxStepIdx: number;
	onStepClick: (s: NavigableStep) => void;
	/** 1.º–2.º ciclo children see a note about the Hoopi project on the activities step. */
	showHoopiInfo: boolean;
	athlete: {
		name: string;
		setName: (v: string) => void;
		birthDate: string;
		setBirthDate: (v: string) => void;
		schoolYear: string;
		setSchoolYear: (v: string) => void;
		gender: string;
		setGender: (v: string) => void;
		nif: string;
		setNif: (v: string) => void;
		cc: string;
		setCc: (v: string) => void;
		ccValidity: string;
		setCcValidity: (v: string) => void;
		idDocumentType: IdDocumentType;
		setIdDocumentType: (v: IdDocumentType) => void;
		idDocumentOriginal?: IdDocumentValue | null;
		address: string;
		setAddress: (v: string) => void;
		zipCode: string;
		setZipCode: (v: string) => void;
		city: string;
		setCity: (v: string) => void;
		height: string;
		setHeight: (v: string) => void;
		weight: string;
		setWeight: (v: string) => void;
		isColegioStudent: boolean | null;
		setIsColegioStudent: (v: boolean | null) => void;
		isEducatorChild: boolean | null;
		setIsEducatorChild: (v: boolean | null) => void;
		phone: string;
		setPhone: (v: string) => void;
		shortName: string;
	};
	activities: ActivityGroupResponse[];
	activitiesLoading: boolean;
	birthYear: number | null;
	selections: { sport: string; level: string }[];
	setSelections: (v: { sport: string; level: string }[]) => void;
	hasSibling: boolean | null;
	setHasSibling: (v: boolean | null) => void;
	siblingName: string;
	setSiblingName: (v: string) => void;
	isCoachChild: boolean | null;
	setIsCoachChild: (v: boolean | null) => void;
	parent: {
		name: string;
		setName: (v: string) => void;
		email: string;
		setEmail: (v: string) => void;
		phone: string;
		setPhone: (v: string) => void;
		nif: string;
		setNif: (v: string) => void;
		cc: string;
		setCc: (v: string) => void;
		ccValidity: string;
		setCcValidity: (v: string) => void;
		idDocumentType: IdDocumentType;
		setIdDocumentType: (v: IdDocumentType) => void;
		idDocumentOriginal?: IdDocumentValue | null;
		relation: string;
		setRelation: (v: string) => void;
		whatsApp: boolean | null;
		setWhatsApp: (v: boolean | null) => void;
	};
	consentCancel: boolean;
	setConsentCancel: (v: boolean) => void;
	consentData: boolean;
	setConsentData: (v: boolean) => void;
	consentImage: boolean;
	setConsentImage: (v: boolean) => void;
	observations: string;
	setObservations: (v: string) => void;
	submitting: boolean;
	submitError: string | null;
	submitFieldErrors?: Record<string, string> | null;
	onSubmit: () => void;
	onAthleteBack: () => void;
	onStepBack: (s: NavigableStep) => void;
	onStepNext: (s: NavigableStep) => void;
	onConfirmedMatch?: (match: AthleteMatchResponse) => void;
	submissionResult: {
		athleteId: string;
		parentId: string;
		whatsappLinks: { sport: string; level: string; link: string }[];
		uploadToken: string | null;
		enrollments: EnrollmentOutcome[];
		calendarLinks: { sport: string; level: string; link: string }[];
	} | null;
	onConclude?: () => void;
	existingDocuments?: DocumentSummary[];
}

export function EnrollmentSteps({
	step,
	maxStepIdx,
	onStepClick,
	showHoopiInfo,
	athlete,
	activities,
	activitiesLoading,
	birthYear,
	selections,
	setSelections,
	hasSibling,
	setHasSibling,
	siblingName,
	setSiblingName,
	isCoachChild,
	setIsCoachChild,
	parent,
	consentCancel,
	setConsentCancel,
	consentData,
	setConsentData,
	consentImage,
	setConsentImage,
	observations,
	setObservations,
	submitting,
	submitError,
	submitFieldErrors,
	onSubmit,
	onAthleteBack,
	onStepBack,
	onStepNext,
	onConfirmedMatch,
	submissionResult,
	onConclude,
	existingDocuments,
}: Readonly<Props>) {
	const preselect = usePreselectedActivity();
	return (
		<>
			<Stepper
				steps={STEPS}
				current={step}
				maxReachedIdx={maxStepIdx}
				onStepClick={onStepClick}
				label={pt.enrollment.stepperLabel}
			/>

			{step === "activities" && (
				<StepActivities
					activities={activities}
					loading={activitiesLoading}
					birthYear={birthYear}
					schoolYear={athlete.schoolYear}
					selections={selections}
					setSelections={setSelections}
					athleteName={athlete.shortName}
					athleteGender={athlete.gender}
					onBack={onAthleteBack}
					ageQuestion={{
						birthDate: athlete.birthDate,
						setBirthDate: athlete.setBirthDate,
						schoolYear: athlete.schoolYear,
						setSchoolYear: athlete.setSchoolYear,
					}}
					showHoopiInfo={showHoopiInfo}
					preselect={preselect}
					onNext={() => onStepNext("activities")}
				/>
			)}

			{step === "athlete" && (
				<StepAthlete
					name={athlete.name}
					setName={athlete.setName}
					birthDate={athlete.birthDate}
					gender={athlete.gender}
					setGender={athlete.setGender}
					nif={athlete.nif}
					setNif={athlete.setNif}
					cc={athlete.cc}
					setCc={athlete.setCc}
					ccValidity={athlete.ccValidity}
					setCcValidity={athlete.setCcValidity}
					idDocumentType={athlete.idDocumentType}
					setIdDocumentType={athlete.setIdDocumentType}
					idDocumentOriginal={athlete.idDocumentOriginal}
					address={athlete.address}
					setAddress={athlete.setAddress}
					zipCode={athlete.zipCode}
					setZipCode={athlete.setZipCode}
					city={athlete.city}
					setCity={athlete.setCity}
					height={athlete.height}
					setHeight={athlete.setHeight}
					weight={athlete.weight}
					setWeight={athlete.setWeight}
					isColegioStudent={athlete.isColegioStudent}
					setIsColegioStudent={athlete.setIsColegioStudent}
					isEducatorChild={athlete.isEducatorChild}
					setIsEducatorChild={athlete.setIsEducatorChild}
					athletePhone={athlete.phone}
					setAthletePhone={athlete.setPhone}
					onBack={() => onStepBack("athlete")}
					onNext={() => onStepNext("athlete")}
					onConfirmedMatch={onConfirmedMatch}
				/>
			)}

			{step === "extra" && (
				<StepExtra
					hasSibling={hasSibling}
					setHasSibling={setHasSibling}
					siblingName={siblingName}
					setSiblingName={setSiblingName}
					isCoachChild={isCoachChild}
					setIsCoachChild={setIsCoachChild}
					athleteName={athlete.shortName}
					athleteGender={athlete.gender}
					onBack={() => onStepBack("extra")}
					onNext={() => onStepNext("extra")}
				/>
			)}

			{step === "parent" && (
				<StepParent
					name={parent.name}
					setName={parent.setName}
					email={parent.email}
					setEmail={parent.setEmail}
					phone={parent.phone}
					setPhone={parent.setPhone}
					nif={parent.nif}
					setNif={parent.setNif}
					cc={parent.cc}
					setCc={parent.setCc}
					ccValidity={parent.ccValidity}
					setCcValidity={parent.setCcValidity}
					idDocumentType={parent.idDocumentType}
					setIdDocumentType={parent.setIdDocumentType}
					idDocumentOriginal={parent.idDocumentOriginal}
					relation={parent.relation}
					setRelation={parent.setRelation}
					whatsApp={parent.whatsApp}
					setWhatsApp={parent.setWhatsApp}
					athleteName={athlete.shortName}
					athleteGender={athlete.gender}
					onBack={() => onStepBack("parent")}
					onNext={() => onStepNext("parent")}
				/>
			)}

			{step === "summary" && (
				<StepSummary
					consentCancel={consentCancel}
					setConsentCancel={setConsentCancel}
					consentData={consentData}
					setConsentData={setConsentData}
					consentImage={consentImage}
					setConsentImage={setConsentImage}
					observations={observations}
					setObservations={setObservations}
					submitting={submitting}
					submitError={submitError}
					fieldErrors={submitFieldErrors}
					onFixStep={onStepClick}
					onSubmit={onSubmit}
					onBack={() => onStepBack("summary")}
					review={[
						{
							title: t("enrollment.steps.activities"),
							onEdit: () => onStepClick("activities"),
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
							onEdit: () => onStepClick("athlete"),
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
							onEdit: () => onStepClick("parent"),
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
					]}
				/>
			)}

			{step === "uploads" && submissionResult && (
				<StepUploads
					athleteId={submissionResult.athleteId}
					parentId={submissionResult.parentId}
					uploadToken={submissionResult.uploadToken}
					athleteName={athlete.shortName}
					athleteGender={athlete.gender}
					whatsappLinks={submissionResult.whatsappLinks}
					calendarLinks={submissionResult.calendarLinks}
					enrollments={submissionResult.enrollments}
					onConclude={onConclude ?? (() => {})}
					existingDocuments={existingDocuments}
				/>
			)}
		</>
	);
}
