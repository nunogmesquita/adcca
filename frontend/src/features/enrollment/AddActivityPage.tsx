import { useState } from "react";
import { useNavigate } from "react-router";
import {
	type ActiveSport,
	type ActivityGroupResponse,
	type ActivitySelection,
	type AthleteRenewalData,
	type EnrollmentSubmissionResponse,
	fetchAthleteActiveSports,
	fetchAthleteRenewalData,
	fetchChangePreview,
	submitAddActivity,
} from "@/api/client";
import { getParentVerificationToken } from "@/api/parentVerification";
import { EnrollmentSuccess } from "@/components/form";
import { usePortalReturn } from "@/features/parent/usePortalReturn";
import { useActivityGroups } from "@/hooks/useActivityGroups";
import { useAsync } from "@/hooks/useAsync";
import { useStepHistory } from "@/hooks/useStepHistory";
import { t } from "@/i18n";
import { errorMessage } from "@/utils/errorMessage";
import { genderKey } from "@/utils/genderKey";
import { useForwardPreselection, usePreselectedActivity } from "./activityPreselection";
import { includesActivity, sameActivity } from "./activitySelection";
import { ChangePreviewPanel } from "./components/ChangePreviewPanel";
import { OwnAthletePage } from "./components/OwnAthletePage";
import { SubmissionOutcome } from "./components/SubmissionOutcome";
import { StepActivities } from "./steps/StepActivities";
import { StepConfirmChanges } from "./steps/StepConfirmChanges";

const SEARCH = "/inscricoes/adicionar";

export function AddActivityPage() {
	const { activities, loading } = useActivityGroups();

	return (
		<OwnAthletePage searchPath={SEARCH} load={loadAthlete}>
			{({ athlete, activeSports }) => (
				<ChangeActivities
					athlete={athlete}
					activeSports={activeSports}
					activities={activities}
					activitiesLoading={loading}
				/>
			)}
		</OwnAthletePage>
	);
}

async function loadAthlete(id: string, token: string) {
	const [athlete, activeSports] = await Promise.all([
		fetchAthleteRenewalData(id, token),
		fetchAthleteActiveSports(id, token),
	]);
	return { athlete, activeSports };
}

interface ChangeActivitiesProps {
	readonly athlete: AthleteRenewalData;
	/** What the athlete does this season, also on a waiting list. */
	readonly activeSports: ActiveSport[];
	readonly activities: ActivityGroupResponse[];
	readonly activitiesLoading: boolean;
}

/** Adds, swaps or removes activities in one go: choose, check what it costs, done. */
function ChangeActivities({
	athlete,
	activeSports,
	activities,
	activitiesLoading,
}: ChangeActivitiesProps) {
	const navigate = useNavigate();
	const forward = useForwardPreselection();
	const portal = usePortalReturn();
	const preselect = usePreselectedActivity();

	const [step, setStep] = useState<"activities" | "confirm" | "success">("activities");
	const goBack = useStepHistory({
		step,
		setStep,
		initialStep: "activities",
		exitSteps: ["success"],
	});
	const [selections, setSelections] = useState<ActivitySelection[]>([]);
	const [removals, setRemovals] = useState<ActivitySelection[]>([]);
	const [cancelAnyway, setCancelAnyway] = useState(false);
	const [submitting, setSubmitting] = useState(false);
	const [error, setError] = useState<string | null>(null);
	const [result, setResult] = useState<EnrollmentSubmissionResponse | null>(null);

	const willArchive =
		selections.length === 0 && activeSports.length > 0 && removals.length >= activeSports.length;
	const preview = useAsync(
		() => fetchChangePreview(athlete.id, { selections, removals }, getParentVerificationToken()),
		[athlete.id, selections, removals],
		step === "confirm",
	);

	async function submit() {
		setSubmitting(true);
		setError(null);
		try {
			setResult(
				await submitAddActivity(
					{
						athleteId: athlete.id,
						selections,
						removals,
						cancelRemovalsIfWaitlisted: cancelAnyway,
					},
					getParentVerificationToken(),
				),
			);
			setStep("success");
		} catch (err) {
			setError(errorMessage(err, t("enrollment.addActivity.errorSubmit")));
		} finally {
			setSubmitting(false);
		}
	}

	return (
		<>
			{step === "activities" && (
				<StepActivities
					activities={activities.filter((a) => !includesActivity(activeSports, a))}
					loading={activitiesLoading}
					athlete={{ ...athlete, schoolYear: athlete.schoolYear ?? "" }}
					selections={selections}
					setSelections={setSelections}
					preselect={preselect}
					onBack={() => navigate(forward(SEARCH))}
					onNext={() => setStep("confirm")}
					enrolledActivities={activeSports.flatMap(({ status, waitlistRank, ...sport }) => {
						const activity = activities.find((a) => sameActivity(a, sport));
						return activity ? [{ activity, status, waitlistRank }] : [];
					})}
					removals={removals}
					setRemovals={setRemovals}
				/>
			)}

			{step === "confirm" && (
				<StepConfirmChanges
					athlete={athlete}
					activities={activities}
					selections={selections}
					removals={removals}
					willArchive={willArchive}
					preview={
						preview.status === "ready" && (
							<ChangePreviewPanel
								preview={preview.data}
								hasRemovals={removals.length > 0}
								cancelAnyway={cancelAnyway}
								onCancelAnywayChange={setCancelAnyway}
							/>
						)
					}
					submitting={submitting}
					error={error}
					onBack={() => goBack("activities")}
					onConfirm={submit}
				/>
			)}

			{step === "success" && result && (
				<EnrollmentSuccess
					title={t("enrollment.addActivity.successChangesTitle")}
					subtitle={
						willArchive
							? t(`gendered.${genderKey(athlete.gender)}.archivedByChanges`, { name: athlete.name })
							: t("enrollment.addActivity.successChangesMessage", { name: athlete.name })
					}
					onConclude={() => navigate(portal.done("/"))}
				>
					<SubmissionOutcome result={result} />
				</EnrollmentSuccess>
			)}
		</>
	);
}
