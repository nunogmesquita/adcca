import { type ReactNode, useEffect, useMemo, useState } from "react";
import { useNavigate, useParams } from "react-router";
import {
	type ActiveSport,
	type ActivityGroupResponse,
	type EnrollmentSubmissionResponse,
	fetchAthleteActiveSports,
	fetchAthleteRenewalData,
	fetchChangePreview,
	submitAddActivity,
} from "@/api/client";
import { getParentVerificationToken } from "@/api/parentVerification";
import {
	CalendarLinks,
	EnrollmentOutcomeList,
	FormPageHeader,
	WhatsAppGroupLinks,
} from "@/components/form";
import { EnrollmentSuccess } from "@/components/form/EnrollmentSuccess";
import { NavButtons } from "@/components/form/NavButtons";
import { BackButton } from "@/components/ui";
import { usePortalReturn } from "@/features/parent/usePortalReturn";
import { useActiveSeason } from "@/hooks/useActiveSeason";
import { useActivityGroups } from "@/hooks/useActivityGroups";
import { useAsync } from "@/hooks/useAsync";
import { useStepHistory } from "@/hooks/useStepHistory";
import { t } from "@/i18n";
import { parseLocalDate } from "@/utils/dateUtils";
import { errorMessage } from "@/utils/errorMessage";
import { genderKey } from "@/utils/genderKey";
import { money } from "@/utils/money";
import { useForwardPreselection, usePreselectedActivity } from "./activityPreselection";
import { ChangePreviewPanel } from "./components/ChangePreviewPanel";
import { StepActivities } from "./steps/StepActivities";

type PageStep = "activities" | "confirm" | "success";

type Selection = { sport: string; level: string };

export function AddActivityPage() {
	const { id } = useParams<{ id: string }>();
	const navigate = useNavigate();
	const forward = useForwardPreselection();
	const portal = usePortalReturn();
	const { season } = useActiveSeason();

	const preselect = usePreselectedActivity();
	const [step, setStep] = useState<PageStep>("activities");
	const goBack = useStepHistory({
		step,
		setStep,
		initialStep: "activities",
		exitSteps: ["success"],
	});
	const [selections, setSelections] = useState<Selection[]>([]);
	const [removals, setRemovals] = useState<Selection[]>([]);
	const [submitting, setSubmitting] = useState(false);
	const [submitError, setSubmitError] = useState<string | null>(null);
	const [result, setResult] = useState<EnrollmentSubmissionResponse | null>(null);
	const [archived, setArchived] = useState(false);

	// Athlete data
	const [athleteName, setAthleteName] = useState("");
	const [athleteGender, setAthleteGender] = useState("");
	const [birthYear, setBirthYear] = useState<number | null>(null);
	const [schoolYear, setSchoolYear] = useState("");

	// Already enrolled sports (ACTIVE + WAITLISTED) with status and waitlist rank
	const [activeSports, setActiveSports] = useState<ActiveSport[]>([]);

	// Loading states
	const [loadingData, setLoadingData] = useState(true);
	const [loadError, setLoadError] = useState<string | null>(null);

	// Activities
	const { activities, loading: loadingActivities } = useActivityGroups();

	useEffect(() => {
		if (!id) return;

		// The athlete is only served to its verified parent; without a live token, verify again.
		const token = getParentVerificationToken();
		if (!token) {
			navigate(portal.verify("/inscricoes/adicionar"), { replace: true });
			return;
		}

		Promise.all([fetchAthleteRenewalData(id, token), fetchAthleteActiveSports(id, token)])
			.then(([athleteData, sports]) => {
				setAthleteName(athleteData.name);
				setAthleteGender(athleteData.gender);
				setBirthYear(
					athleteData.birthDate ? parseLocalDate(athleteData.birthDate).getFullYear() : null,
				);
				setSchoolYear(athleteData.schoolYear ?? "");
				setActiveSports(sports);
				setLoadError(null);
			})
			.catch((err) => {
				setLoadError(errorMessage(err, t("enrollment.addActivity.errorLoadAthlete")));
			})
			.finally(() => setLoadingData(false));
	}, [id, navigate, portal.verify]);

	const enrolledKeys = useMemo(
		() => new Set(activeSports.map((s) => `${s.sport}::${s.level}`)),
		[activeSports],
	);

	// Filter out already-enrolled activities from the addable list
	const availableActivities = useMemo(
		() => activities.filter((a) => !enrolledKeys.has(`${a.sport}::${a.level}`)),
		[activities, enrolledKeys],
	);

	// Enrolled activities with their status/rank, for the removable list
	const enrolledInfos = useMemo(() => {
		return activeSports.flatMap((sport) => {
			const activity = activities.find((a) => a.sport === sport.sport && a.level === sport.level);
			return activity ? [{ activity, status: sport.status, waitlistRank: sport.waitlistRank }] : [];
		});
	}, [activities, activeSports]);

	// After this change, would the athlete have zero remaining enrolled activities?
	const willArchive = useMemo(() => {
		if (selections.length > 0) return false;
		return activeSports.length > 0 && removals.length >= activeSports.length;
	}, [selections, removals, activeSports]);

	const [cancelAnyway, setCancelAnyway] = useState(false);
	const preview = useAsync(
		() => fetchChangePreview(id ?? "", { selections, removals }, getParentVerificationToken()),
		[id, step === "confirm", selections, removals],
		step === "confirm" && Boolean(id),
	);

	async function handleSubmit() {
		if (!id) return;

		setSubmitting(true);
		setSubmitError(null);

		try {
			const response = await submitAddActivity(
				{ athleteId: id, selections, removals, cancelRemovalsIfWaitlisted: cancelAnyway },
				getParentVerificationToken(),
			);
			setResult(response);
			setArchived(willArchive);
			setStep("success");
		} catch (err) {
			setSubmitError(errorMessage(err, t("enrollment.addActivity.errorSubmit")));
		} finally {
			setSubmitting(false);
		}
	}

	const pageHeader = (
		<FormPageHeader
			title={t("enrollment.pageTitle")}
			subtitle={season ? t("enrollment.season", { season }) : null}
		/>
	);

	if (loadingData) {
		return (
			<div>
				{pageHeader}
				<div className="container max-w-2xl py-10 text-center">
					<p className="text-body-md text-on-surface-variant">
						{t("enrollment.addActivity.loadingAthlete")}
					</p>
				</div>
			</div>
		);
	}

	if (loadError) {
		return (
			<div>
				{pageHeader}
				<div className="container max-w-2xl py-10 space-y-4">
					<p className="text-sm text-status-danger-text">{loadError}</p>
					<BackButton to={portal.done(forward("/inscricoes/adicionar"))} />
				</div>
			</div>
		);
	}

	return (
		<div>
			{pageHeader}

			<div className="container max-w-2xl py-10">
				{step === "activities" && (
					<StepActivities
						activities={availableActivities}
						loading={loadingActivities}
						birthYear={birthYear}
						schoolYear={schoolYear}
						selections={selections}
						setSelections={setSelections}
						athleteName={athleteName}
						athleteGender={athleteGender}
						onBack={() => navigate(forward("/inscricoes/adicionar"))}
						onNext={() => setStep("confirm")}
						enrolledActivities={enrolledInfos}
						removals={removals}
						setRemovals={setRemovals}
						preselect={preselect}
					/>
				)}

				{step === "confirm" && (
					<ConfirmStep
						athleteName={athleteName}
						athleteGender={athleteGender}
						selections={selections}
						removals={removals}
						activities={activities}
						willArchive={willArchive}
						preview={
							preview.status === "ready" ? (
								<ChangePreviewPanel
									preview={preview.data}
									hasRemovals={removals.length > 0}
									cancelAnyway={cancelAnyway}
									onCancelAnywayChange={setCancelAnyway}
								/>
							) : null
						}
						submitting={submitting}
						submitError={submitError}
						onBack={() => goBack("activities")}
						onConfirm={handleSubmit}
					/>
				)}

				{step === "success" && result && (
					<EnrollmentSuccess
						title={t("enrollment.addActivity.successChangesTitle")}
						subtitle={
							archived
								? t(`gendered.${genderKey(athleteGender)}.archivedByChanges`, { name: athleteName })
								: t("enrollment.addActivity.successChangesMessage", { name: athleteName })
						}
						onConclude={() => navigate(portal.done("/"))}
					>
						<EnrollmentOutcomeList outcomes={result.enrollments ?? []} />
						{result.whatsappLinks.length > 0 && <WhatsAppGroupLinks links={result.whatsappLinks} />}
						<CalendarLinks links={result.calendarLinks ?? []} />
					</EnrollmentSuccess>
				)}
			</div>
		</div>
	);
}

// --- Confirm Step ---

function ChangeCard({
	sport,
	level,
	activities,
	tone,
}: Readonly<{
	sport: string;
	level: string;
	activities: ActivityGroupResponse[];
	tone: "add" | "remove";
}>) {
	const activity = activities.find((a) => a.sport === sport && a.level === level);
	const label = activity?.program === "Hoopi" ? t("pages.schedules.hoopiPrefix", { sport }) : sport;
	const cls =
		tone === "add"
			? "border-primary bg-primary/5"
			: "border-status-danger-text/30 bg-status-danger-bg";
	return (
		<div className={`border-2 p-4 ${cls}`}>
			<div className="text-headline-sm text-on-surface">{label}</div>
			<div className="mt-0.5 text-xs font-medium text-secondary-ink">{level}</div>
			{activity && (
				<div className="mt-1 text-xs text-text-muted">
					{activity.location} · {t("common.pricePerMonth", { price: money(activity.price) })}
				</div>
			)}
		</div>
	);
}

function ConfirmStep({
	athleteName,
	athleteGender,
	selections,
	removals,
	activities,
	willArchive,
	preview,
	submitting,
	submitError,
	onBack,
	onConfirm,
}: Readonly<{
	athleteName: string;
	athleteGender: string;
	selections: { sport: string; level: string }[];
	removals: { sport: string; level: string }[];
	activities: ActivityGroupResponse[];
	willArchive: boolean;
	preview: ReactNode;
	submitting: boolean;
	submitError: string | null;
	onBack: () => void;
	onConfirm: () => void;
}>) {
	return (
		<div className="space-y-5">
			<h2 className="text-headline-lg text-on-surface">
				{t("enrollment.addActivity.changesTitle")}
			</h2>
			<p className="text-body-md text-on-surface-variant">
				{t("enrollment.addActivity.changesSubtitle", { name: athleteName })}
			</p>

			{selections.length > 0 && (
				<div className="space-y-3">
					<h3 className="text-label text-on-surface-variant">
						{t("enrollment.addActivity.addedSectionTitle")}
					</h3>
					{selections.map((sel) => (
						<ChangeCard
							key={`add-${sel.sport}-${sel.level}`}
							sport={sel.sport}
							level={sel.level}
							activities={activities}
							tone="add"
						/>
					))}
				</div>
			)}

			{removals.length > 0 && (
				<div className="space-y-3">
					<h3 className="text-label text-on-surface-variant">
						{t("enrollment.addActivity.removedSectionTitle")}
					</h3>
					{removals.map((sel) => (
						<ChangeCard
							key={`remove-${sel.sport}-${sel.level}`}
							sport={sel.sport}
							level={sel.level}
							activities={activities}
							tone="remove"
						/>
					))}
				</div>
			)}

			{preview}

			{willArchive && (
				<div className="border border-status-warning-text/30 bg-status-warning-bg px-4 py-3">
					<p className="text-sm text-status-warning-text">
						{t(`gendered.${genderKey(athleteGender)}.willArchiveNotice`, { name: athleteName })}
					</p>
				</div>
			)}

			{removals.length > 0 && (
				<p className="text-sm text-on-surface-variant">
					{t("enrollment.addActivity.billingNotice")}
				</p>
			)}

			{submitError && (
				<div className="border border-status-danger-text/30 bg-status-danger-bg px-4 py-3">
					<p className="text-sm text-primary">{submitError}</p>
				</div>
			)}

			<NavButtons
				onBack={onBack}
				onNext={onConfirm}
				canProceed={!submitting}
				nextLabel={submitting ? t("enrollment.addActivity.submitting") : t("common.confirm")}
			/>
		</div>
	);
}
