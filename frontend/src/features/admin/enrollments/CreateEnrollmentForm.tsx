import { useState } from "react";
import { type AthleteDetail, fetchAthleteById } from "@/api/athletes";
import type { Coach } from "@/api/coaches";
import { createAdminEnrollment } from "@/api/enrollments";
import { CheckboxField, CoachChildField, Field, FormSection } from "@/components/form";
import { BackLink, LoadError, LoadingState } from "@/components/ui";
import { Button } from "@/components/ui/Button";
import { AdminEntityForm } from "@/features/admin/shared/AdminEntityForm";
import { AthleteFields } from "@/features/admin/shared/AthleteFields";
import { GuardianFields } from "@/features/admin/shared/GuardianFields";
import {
	athleteProblem,
	athleteValues,
	EMPTY_ATHLETE,
	EMPTY_GUARDIAN,
	guardianValues,
} from "@/features/admin/shared/personValues";
import { useAsync } from "@/hooks/useAsync";
import { t } from "@/i18n";
import { idDocumentOnFile } from "@/utils/idDocuments";
import { ActivitySelectionsField } from "./ActivitySelectionsField";
import {
	emptySelection,
	enrolledGuardianProblem,
	enrollmentRequest,
	selectionsProblem,
} from "./enrollmentValues";
import { useActivityChoices } from "./useActivityChoices";

interface CreateEnrollmentFormProps {
	readonly season: string;
	readonly onSave: () => void;
	readonly onCancel: () => void;
}

/** A new enrolment, for an athlete typed in or for the one already on file it was opened from. */
export function CreateEnrollmentForm({
	preselectedAthleteId,
	...form
}: CreateEnrollmentFormProps & { readonly preselectedAthleteId?: string }) {
	const preselected = useAsync(
		() => fetchAthleteById(preselectedAthleteId as string),
		[preselectedAthleteId],
		Boolean(preselectedAthleteId),
	);

	if (preselectedAthleteId && preselected.status !== "ready") {
		return (
			<div className="max-w-4xl">
				<BackLink onClick={form.onCancel} className="mb-6">
					{t("admin.enrollments.backToEnrollments")}
				</BackLink>
				{preselected.status === "error" ? (
					<LoadError
						message={t("admin.enrollments.form.athleteLoadError")}
						onRetry={preselected.reload}
					/>
				) : (
					<LoadingState />
				)}
			</div>
		);
	}
	return <NewEnrollment key={preselectedAthleteId} preselected={preselected.data} {...form} />;
}

function NewEnrollment({
	season,
	preselected,
	onSave,
	onCancel,
}: CreateEnrollmentFormProps & { readonly preselected: AthleteDetail | null }) {
	// The athlete to enrol, already on file; null once the admin chooses to type another one.
	const [existing, setExisting] = useState(preselected);
	const [athlete, setAthlete] = useState(preselected ? athleteValues(preselected) : EMPTY_ATHLETE);
	const [guardian, setGuardian] = useState(
		preselected ? guardianValues(preselected.parent) : EMPTY_GUARDIAN,
	);
	const [selections, setSelections] = useState(() => [emptySelection()]);
	const [coach, setCoach] = useState<Coach | null>(null);
	const [imageConsent, setImageConsent] = useState(false);
	const [observations, setObservations] = useState("");
	const choices = useActivityChoices(athlete, selections);
	const athleteDocument = preselected && idDocumentOnFile(preselected);
	const guardianDocument = preselected && idDocumentOnFile(preselected.parent);

	function problem(): string | null {
		// What is on file can't be corrected here: if it lacks something, the server says what.
		if (existing) return selectionsProblem(selections);
		return (
			athleteProblem(athlete, athleteDocument) ??
			enrolledGuardianProblem(guardian, guardianDocument) ??
			selectionsProblem(selections)
		);
	}

	async function create() {
		await createAdminEnrollment(
			{
				...enrollmentRequest({
					athlete,
					guardian,
					selections,
					// The coach link decides the discount; this only notes it on the submission. An
					// existing athlete's link is managed on their page, not here.
					isCoachChild: !existing && coach !== null,
					observations,
				}),
				athleteId: existing?.id,
				coachId: existing ? undefined : coach?.id,
				// Unticked is "not asked", not a refusal.
				imageConsent: imageConsent || undefined,
			},
			season,
		);
		onSave();
	}

	return (
		<AdminEntityForm
			title={t("admin.enrollments.createTitle")}
			subtitle={t("admin.activities.season", { season })}
			backLabel={t("admin.enrollments.backToEnrollments")}
			onBack={onCancel}
			check={problem}
			onSubmit={create}
			submitLabel={t("admin.enrollments.submitLabel")}
			submitError={t("common.errorGeneric", {
				action: t("common.errorActions.createEnrollment"),
			})}
		>
			<FormSection title={t("admin.enrollments.form.sectionAthlete")}>
				{existing && (
					<div className="mb-3 flex items-center justify-between">
						<p className="text-xs text-text-light">
							{t("admin.enrollments.form.athletePreselected")}
						</p>
						<Button onClick={() => setExisting(null)} variant="link" size="sm">
							{t("admin.enrollments.form.athleteChange")}
						</Button>
					</div>
				)}
				<AthleteFields
					value={athlete}
					onChange={existing ? undefined : setAthlete}
					documentOnFile={athleteDocument}
				/>
			</FormSection>

			<FormSection title={t("admin.enrollments.form.sectionParent")}>
				<GuardianFields
					value={guardian}
					onChange={existing ? undefined : setGuardian}
					documentOnFile={guardianDocument}
					phoneRequired
				/>
			</FormSection>

			<FormSection title={t("admin.enrollments.form.sectionActivities")}>
				<ActivitySelectionsField value={selections} onChange={setSelections} {...choices} />
			</FormSection>

			<FormSection title={t("admin.enrollments.form.sectionExtra")}>
				<div className="space-y-4">
					{/* Belongs to the athlete, not the enrolment: only asked when this form creates one. */}
					{!existing && (
						<CoachChildField gender={athlete.gender} coach={coach} onChange={setCoach} />
					)}
					<CheckboxField
						label={t("admin.enrollments.form.imageConsent")}
						checked={imageConsent}
						onChange={setImageConsent}
					/>
					<Field label={t("common.observations")} value={observations} onChange={setObservations} />
				</div>
			</FormSection>
		</AdminEntityForm>
	);
}
