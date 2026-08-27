import { useEffect, useMemo, useState } from "react";
import { useNavigate, useParams } from "react-router";
import {
	type ActivityGroupResponse,
	type ActivitySelection,
	type EnrollmentSubmissionResponse,
	fetchAthleteActiveSports,
	fetchAthleteRenewalData,
	submitAddActivity,
} from "@/api/client";
import { EnrollmentSuccess } from "@/components/form/EnrollmentSuccess";
import { NavButtons } from "@/components/form/NavButtons";
import { Button, PageHero } from "@/components/ui";
import { useActiveSeason } from "@/hooks/useActiveSeason";
import { useActivityGroups } from "@/hooks/useActivityGroups";
import { t } from "@/i18n";
import { StepActivities } from "./steps/StepActivities";

type PageStep = "activities" | "confirm" | "success";

export function AddActivityPage() {
	const { id } = useParams<{ id: string }>();
	const navigate = useNavigate();
	const { season } = useActiveSeason();

	const [step, setStep] = useState<PageStep>("activities");
	const [selections, setSelections] = useState<{ sport: string; level: string }[]>([]);
	const [submitting, setSubmitting] = useState(false);
	const [submitError, setSubmitError] = useState<string | null>(null);
	const [result, setResult] = useState<EnrollmentSubmissionResponse | null>(null);

	// Athlete data
	const [athleteName, setAthleteName] = useState("");
	const [athleteGender, setAthleteGender] = useState("");
	const [birthYear, setBirthYear] = useState<number | null>(null);
	const [schoolYear, setSchoolYear] = useState("");

	// Already enrolled sports
	const [activeSports, setActiveSports] = useState<ActivitySelection[]>([]);

	// Loading states
	const [loadingData, setLoadingData] = useState(true);
	const [loadError, setLoadError] = useState<string | null>(null);

	// Activities
	const { activities, loading: loadingActivities } = useActivityGroups();

	useEffect(() => {
		if (!id) return;

		Promise.all([fetchAthleteRenewalData(id), fetchAthleteActiveSports(id)])
			.then(([athleteData, sports]) => {
				setAthleteName(athleteData.name);
				setAthleteGender(athleteData.gender);
				setBirthYear(athleteData.birthDate ? new Date(athleteData.birthDate).getFullYear() : null);
				setSchoolYear(athleteData.schoolYear ?? "");
				setActiveSports(sports);
				setLoadError(null);
			})
			.catch((err) => {
				setLoadError(
					err instanceof Error ? err.message : t("enrollment.addActivity.errorLoadAthlete"),
				);
			})
			.finally(() => setLoadingData(false));
	}, [id]);

	// Filter out already-enrolled activities
	const availableActivities = useMemo(() => {
		const enrolledKeys = new Set(activeSports.map((s) => `${s.sport}::${s.level}`));
		return activities.filter((a) => !enrolledKeys.has(`${a.sport}::${a.level}`));
	}, [activities, activeSports]);

	// Get the activity details for already-enrolled sports (for greyed-out display)
	const enrolledActivityDetails = useMemo(() => {
		const enrolledKeys = new Set(activeSports.map((s) => `${s.sport}::${s.level}`));
		return activities.filter((a) => enrolledKeys.has(`${a.sport}::${a.level}`));
	}, [activities, activeSports]);

	async function handleSubmit() {
		if (!id) return;

		setSubmitting(true);
		setSubmitError(null);

		try {
			const response = await submitAddActivity({
				athleteId: id,
				selections,
			});
			setResult(response);
			setStep("success");
		} catch (err) {
			setSubmitError(err instanceof Error ? err.message : t("enrollment.addActivity.errorSubmit"));
		} finally {
			setSubmitting(false);
		}
	}

	const pageHeader = (
		<PageHero
			image="/images/adcca/adcca10.jpg"
			title={t("enrollment.pageTitle")}
			subtitle={t("enrollment.season", { season: season ?? "" })}
		/>
	);

	if (loadingData) {
		return (
			<div>
				{pageHeader}
				<div className="container max-w-2xl py-10 text-center">
					<p className="text-sm text-text-light">{t("enrollment.addActivity.loadingAthlete")}</p>
				</div>
			</div>
		);
	}

	if (loadError) {
		return (
			<div>
				{pageHeader}
				<div className="container max-w-2xl py-10 text-center space-y-4">
					<p className="text-sm text-red-500">{loadError}</p>
					<Button variant="ghost" onClick={() => navigate("/inscricoes/adicionar")}>
						{t("common.back")}
					</Button>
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
						onBack={() => navigate("/inscricoes/adicionar")}
						onNext={() => setStep("confirm")}
						enrolledActivities={enrolledActivityDetails}
					/>
				)}

				{step === "confirm" && (
					<ConfirmStep
						athleteName={athleteName}
						selections={selections}
						activities={availableActivities}
						submitting={submitting}
						submitError={submitError}
						onBack={() => setStep("activities")}
						onConfirm={handleSubmit}
					/>
				)}

				{step === "success" && result && (
					<EnrollmentSuccess
						title={t("enrollment.addActivity.successTitle")}
						subtitle={t("enrollment.addActivity.successMessage", {
							name: athleteName,
							count: result.enrollmentCount,
						})}
						onConclude={() => navigate("/")}
					>
						{result.whatsappLinks.length > 0 && <WhatsAppLinksCard links={result.whatsappLinks} />}
					</EnrollmentSuccess>
				)}
			</div>
		</div>
	);
}

// --- Confirm Step ---

function ConfirmStep({
	athleteName,
	selections,
	activities,
	submitting,
	submitError,
	onBack,
	onConfirm,
}: Readonly<{
	athleteName: string;
	selections: { sport: string; level: string }[];
	activities: ActivityGroupResponse[];
	submitting: boolean;
	submitError: string | null;
	onBack: () => void;
	onConfirm: () => void;
}>) {
	return (
		<div className="space-y-5">
			<h2 className="font-heading text-2xl font-semibold text-gray-800">
				{t("enrollment.addActivity.confirmTitle")}
			</h2>
			<p className="text-sm text-text-light">
				{t("enrollment.addActivity.confirmSubtitle", { name: athleteName })}
			</p>

			<div className="space-y-3">
				{selections.map((sel) => {
					const activity = activities.find((a) => a.sport === sel.sport && a.level === sel.level);
					return (
						<div
							key={`${sel.sport}-${sel.level}`}
							className="rounded-lg border-2 border-primary bg-primary/5 p-4"
						>
							<div className="font-heading text-base font-semibold text-gray-800">
								{activity?.program === "Hoopi"
									? t("pages.schedules.hoopiPrefix", { sport: sel.sport })
									: sel.sport}
							</div>
							<div className="mt-0.5 text-xs font-medium text-secondary">
								{activity?.levelDisplayName ?? sel.level}
							</div>
							{activity && (
								<div className="mt-1 text-xs text-text-light">
									{activity.location} ·{" "}
									{t("common.pricePerMonth", { price: String(activity.price) })}
								</div>
							)}
						</div>
					);
				})}
			</div>

			{submitError && (
				<div className="rounded-lg border border-red-200 bg-red-50 px-4 py-3">
					<p className="text-sm text-red-600">{submitError}</p>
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

// --- WhatsApp Links Card ---

function WhatsAppLinksCard({
	links,
}: Readonly<{ links: { sport: string; level: string; link: string }[] }>) {
	return (
		<div className="rounded-xl border border-green-200 bg-green-50 p-6 space-y-3">
			<div className="flex items-center gap-2">
				<span className="text-xl">💬</span>
				<h3 className="text-sm font-semibold text-gray-800">
					{t("enrollment.stepUploads.whatsappTitle")}
				</h3>
			</div>
			<p className="text-xs text-text-light">{t("enrollment.stepUploads.whatsappDescription")}</p>
			<div className="space-y-2">
				{links.map((link) => (
					<div
						key={`${link.sport}-${link.level}`}
						className="flex items-center justify-between rounded-lg border border-green-300 bg-white px-4 py-3"
					>
						<span className="text-sm font-medium text-gray-800">
							{link.sport} — {link.level}
						</span>
						<a
							href={link.link}
							target="_blank"
							rel="noopener noreferrer"
							className="rounded-lg bg-green-600 px-4 py-1.5 text-xs font-semibold text-white transition hover:bg-green-700"
						>
							{t("enrollment.stepUploads.whatsappJoinBtn")}
						</a>
					</div>
				))}
			</div>
		</div>
	);
}
