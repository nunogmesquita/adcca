import { useMemo, useState } from "react";
import {
	deleteAdminEnrollment,
	type EnrollmentSubmissionAdmin,
	updateAdminEnrollment,
} from "@/api/enrollments";
import { Field } from "@/components/form";
import {
	ConfirmDialog,
	DetailSection,
	editTitle,
	SectionEditDialog,
	useSectionEdit,
} from "@/components/ui";
import { genderLabel } from "@/data/constants";
import { AdminDetailPage } from "@/features/admin/shared/AdminDetailPage";
import { AthleteFields } from "@/features/admin/shared/AthleteFields";
import { GuardianFields } from "@/features/admin/shared/GuardianFields";
import { athleteProblem } from "@/features/admin/shared/personValues";
import { OriginalSubmissionView } from "@/features/parent/components/OriginalSubmissionView";
import { useAction } from "@/hooks/useAction";
import { t } from "@/i18n";
import { formatDate } from "@/utils/dateUtils";
import { idDocumentOnFile } from "@/utils/idDocuments";
import { formatSchoolYear } from "@/utils/schoolYear";
import { ActivitySelectionsField } from "./ActivitySelectionsField";
import {
	type EnrollmentValues,
	enrolledGuardianProblem,
	enrollmentRequest,
	enrollmentValues,
	selectionsProblem,
} from "./enrollmentValues";
import { useActivityChoices } from "./useActivityChoices";

interface EnrollmentFormProps {
	season: string;
	enrollment: EnrollmentSubmissionAdmin;
	/** Back to the list, after going back or deleting; the list reloads to show any edits. */
	onClose: () => void;
}

/**
 * An activity enrolment, one section at a time: each section's Editar opens its fields in an
 * EditDialog, and every save sends the whole enrolment with that section changed.
 */
export function EnrollmentForm({ season, enrollment, onClose }: Readonly<EnrollmentFormProps>) {
	const [current, setCurrent] = useState(enrollment);
	const [confirmingDelete, setConfirmingDelete] = useState(false);
	const removal = useAction(t("common.errorGeneric", { action: t("common.errorActions.delete") }));

	const values = useMemo(() => enrollmentValues(current), [current]);
	const athlete = useSectionEdit(values.athlete);
	const guardian = useSectionEdit(values.guardian);
	const activities = useSectionEdit(values.selections);
	const observations = useSectionEdit(values.observations);
	const choices = useActivityChoices(
		values.athlete,
		activities.draft ?? values.selections,
		values.selections,
	);

	async function save(section: Partial<EnrollmentValues>) {
		setCurrent(
			await updateAdminEnrollment(current.id, enrollmentRequest({ ...values, ...section })),
		);
	}

	async function remove() {
		if (await removal.run(() => deleteAdminEnrollment(current.id))) onClose();
		else setConfirmingDelete(false);
	}

	const athleteTitle = t("admin.enrollments.form.sectionAthlete");
	const guardianTitle = t("admin.enrollments.form.sectionParent");
	const activitiesTitle = t("admin.enrollments.form.sectionActivities");
	const extraTitle = t("admin.enrollments.form.sectionExtra");
	const athleteDocument = idDocumentOnFile(values.athlete);
	const guardianDocument = idDocumentOnFile(values.guardian);

	return (
		<AdminDetailPage
			backLabel={t("admin.enrollments.backToEnrollments")}
			onBack={onClose}
			title={current.athlete.name}
			subtitle={[
				genderLabel(current.athlete.gender),
				formatDate(current.athlete.birthDate),
				formatSchoolYear(current.athlete.schoolYear) || t("admin.enrollments.noSchoolYear"),
			].join(" · ")}
			onDelete={() => setConfirmingDelete(true)}
			error={removal.error}
		>
			<p className="-mt-4 mb-6 text-xs text-text-light">
				{t("admin.enrollments.enrolledAt", { date: formatDate(current.createdAt), season })}
			</p>

			<DetailSection title={athleteTitle} onEdit={athlete.open}>
				<AthleteFields value={values.athlete} />
			</DetailSection>

			<DetailSection title={guardianTitle} onEdit={guardian.open}>
				<GuardianFields value={values.guardian} />
			</DetailSection>

			<DetailSection title={activitiesTitle} onEdit={activities.open}>
				<div className="flex flex-wrap gap-2">
					{values.selections.map((selection) => (
						<span
							key={selection.id}
							className="rounded bg-primary/10 px-2 py-1 text-sm font-medium text-primary"
						>
							{selection.sport} — {selection.level}
						</span>
					))}
				</div>
			</DetailSection>

			<DetailSection title={extraTitle} onEdit={observations.open}>
				<ObservationsField value={values.observations} />
			</DetailSection>

			{current.original && (
				<DetailSection title={t("admin.enrollments.form.sectionOriginal")}>
					<p className="mb-3 text-xs text-text-light">
						{t("admin.enrollments.form.originalIntro", {
							date: formatDate(current.original.takenAt ?? current.createdAt),
						})}
					</p>
					<OriginalSubmissionView original={current.original} />
				</DetailSection>
			)}

			<SectionEditDialog
				edit={athlete}
				title={editTitle(athleteTitle)}
				maxWidth="max-w-2xl"
				check={(draft) => athleteProblem(draft, athleteDocument)}
				onSave={(draft) => save({ athlete: draft })}
			>
				{(draft, setDraft) => (
					<AthleteFields
						value={draft}
						onChange={setDraft}
						documentOnFile={athleteDocument}
						inDialog
					/>
				)}
			</SectionEditDialog>
			<SectionEditDialog
				edit={guardian}
				title={editTitle(guardianTitle)}
				maxWidth="max-w-2xl"
				check={(draft) => enrolledGuardianProblem(draft, guardianDocument)}
				onSave={(draft) => save({ guardian: draft })}
			>
				{(draft, setDraft) => (
					<GuardianFields
						value={draft}
						onChange={setDraft}
						documentOnFile={guardianDocument}
						phoneRequired
						inDialog
					/>
				)}
			</SectionEditDialog>
			<SectionEditDialog
				edit={activities}
				title={editTitle(activitiesTitle)}
				maxWidth="max-w-2xl"
				check={selectionsProblem}
				onSave={(draft) => save({ selections: draft })}
			>
				{(draft, setDraft) => (
					<ActivitySelectionsField value={draft} onChange={setDraft} {...choices} />
				)}
			</SectionEditDialog>
			<SectionEditDialog
				edit={observations}
				title={editTitle(extraTitle)}
				maxWidth="max-w-2xl"
				onSave={(draft) => save({ observations: draft })}
			>
				{(draft, setDraft) => <ObservationsField value={draft} onChange={setDraft} />}
			</SectionEditDialog>

			<ConfirmDialog
				open={confirmingDelete}
				title={t("admin.enrollments.deleteDialogTitle")}
				message={t("admin.enrollments.deleteConfirm", { name: current.athlete.name })}
				loading={removal.busy}
				onConfirm={remove}
				onCancel={() => setConfirmingDelete(false)}
			>
				<p className="mt-1 text-xs text-text-light">{t("admin.enrollments.deleteWarning")}</p>
			</ConfirmDialog>
		</AdminDetailPage>
	);
}

function ObservationsField({
	value,
	onChange,
}: Readonly<{ value: string; onChange?: (value: string) => void }>) {
	return (
		<div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
			<Field
				label={t("common.observations")}
				value={value}
				editing={onChange !== undefined}
				onChange={(next) => onChange?.(next)}
			/>
		</div>
	);
}
