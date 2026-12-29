import { useState } from "react";
import { Navigate, useNavigate } from "react-router";
import { updateMyProfile } from "@/api/coachProfile";
import { Stepper } from "@/components/form";
import { Alert, Button, PageHeader } from "@/components/ui";
import { t } from "@/i18n";
import { errorMessage } from "@/utils/errorMessage";
import { hasLicences, needsCriminalRecord } from "@/utils/sportRules";
import { useCoachProfile } from "./CoachProfileContext";
import { CoachDocuments, PersonalFields, QualificationFields } from "./CoachProfileFields";
import {
	type CoachProfileFormValue,
	hasLicenceDocuments,
	missingForWelcome,
	profileErrors,
	toFormValue,
	toUpdateRequest,
} from "./profileForm";

type StepKey = "personal" | "qualifications" | "documents";

const STEPS = [
	{ key: "personal", label: () => t("coach.profile.welcome.stepPersonal") },
	{ key: "qualifications", label: () => t("coach.profile.welcome.stepQualifications") },
	{ key: "documents", label: () => t("coach.profile.welcome.stepDocuments") },
] as const;

/**
 * The first time a coach signs in: confirm what the admin filled in, add what is missing, and
 * optionally upload the photo and documents. Each step is saved as the coach moves on, so closing
 * the tab does not lose it; the last one marks the profile complete.
 */
export function WelcomePage() {
	const { profile, setProfile, reload } = useCoachProfile();
	const navigate = useNavigate();
	const [value, setValue] = useState<CoachProfileFormValue | null>(() =>
		profile ? toFormValue(profile) : null,
	);
	const [step, setStep] = useState<StepKey>("personal");
	const [reached, setReached] = useState(0);
	const [problems, setProblems] = useState<string[]>([]);
	const [saving, setSaving] = useState(false);

	if (!profile || !value) return <Navigate to="/treinador" replace />;
	if (profile.profileComplete) return <Navigate to="/treinador" replace />;

	const stepIndex = STEPS.findIndex((s) => s.key === step);
	const isLast = stepIndex === STEPS.length - 1;

	function problemsFor(current: StepKey, v: CoachProfileFormValue): string[] {
		if (current !== "personal") return Object.values(profileErrors(v)).filter(Boolean) as string[];
		const messages = Object.values(profileErrors(v)).filter(Boolean) as string[];
		for (const field of missingForWelcome(v)) {
			messages.push(
				field === "phone"
					? t("coach.profile.welcome.needsPhone")
					: t("coach.profile.welcome.needsBirthDate"),
			);
		}
		return messages;
	}

	function goTo(index: number) {
		const target = STEPS[index];
		if (!target) return;
		setStep(target.key);
		setReached((r) => Math.max(r, index));
		setProblems([]);
	}

	async function next() {
		if (!value) return;
		const found = problemsFor(step, value);
		if (found.length > 0) {
			setProblems(found);
			return;
		}
		setSaving(true);
		setProblems([]);
		try {
			const updated = await updateMyProfile(toUpdateRequest(value, isLast));
			setProfile(updated);
			if (isLast) navigate("/treinador", { replace: true });
			else goTo(stepIndex + 1);
		} catch (err) {
			setProblems([errorMessage(err, t("coach.profile.errorSave"))]);
		} finally {
			setSaving(false);
		}
	}

	return (
		<div className="mx-auto max-w-2xl">
			<PageHeader
				title={t("coach.profile.welcome.title")}
				subtitle={t("coach.profile.welcome.intro")}
				className="mb-6"
			/>

			<Stepper
				steps={STEPS.map((s) => ({ key: s.key, label: s.label() }))}
				current={step}
				maxReachedIdx={reached}
				onStepClick={(key) => goTo(STEPS.findIndex((s) => s.key === key))}
				label={t("coach.profile.welcome.stepsLabel")}
			/>

			<div className="rounded-xl border border-border bg-surface p-5 sm:p-6">
				{step === "personal" && (
					<PersonalFields value={value} onChange={setValue} email={profile.email} />
				)}
				{step === "qualifications" && (
					<QualificationFields
						value={value}
						onChange={setValue}
						availableSports={profile.availableSports}
						licenceDocuments={hasLicenceDocuments(profile.documents)}
					/>
				)}
				{step === "documents" && (
					<div className="space-y-4">
						<p className="text-sm text-text-light">{t("coach.profile.welcome.documentsHint")}</p>
						<CoachDocuments
							coachId={profile.id}
							documents={profile.documents}
							licences={hasLicences("COACH", value.sports)}
							criminalRecord={needsCriminalRecord("COACH", value.sports, profile.securityManager)}
							securityManager={profile.securityManager}
							onUploaded={() => reload()}
						/>
					</div>
				)}

				{problems.length > 0 && (
					<Alert className="mt-4">
						<ul className="list-disc pl-4">
							{problems.map((message) => (
								<li key={message}>{message}</li>
							))}
						</ul>
					</Alert>
				)}

				<div className="mt-6 flex items-center justify-between gap-3">
					{stepIndex > 0 ? (
						<Button variant="outline" disabled={saving} onClick={() => goTo(stepIndex - 1)}>
							{t("coach.profile.welcome.back")}
						</Button>
					) : (
						<span />
					)}
					<Button
						loading={saving}
						loadingText={t(isLast ? "coach.profile.welcome.finishing" : "coach.profile.saving")}
						onClick={next}
					>
						{t(isLast ? "coach.profile.welcome.finish" : "coach.profile.welcome.next")}
					</Button>
				</div>
			</div>
		</div>
	);
}
