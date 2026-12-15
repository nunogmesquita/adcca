import { useEffect, useMemo, useRef, useState } from "react";
import {
	deleteAdminEnrollment,
	type EnrollmentSubmissionAdmin,
	fetchLevelsBySport,
	fetchSports,
	updateAdminEnrollment,
} from "@/api/admin.ts";
import { CheckboxField, Field, IdDocumentFields, SelectField } from "@/components/form";
import { DetailSection, EditDialog, useSectionEdit } from "@/components/ui";
import { reportRequestFailure } from "@/components/ui/ErrorToast";
import { RELATIONS } from "@/data/constants.ts";
import { AdminDetailPage } from "@/features/admin/shared/AdminDetailPage";
import { OriginalSubmissionView } from "@/features/parent/components/OriginalSubmissionView";
import { useActivityGroups } from "@/hooks/useActivityGroups";
import { t } from "@/i18n";
import { levelsOpenToAdmin } from "@/utils/activityEligibility";
import { formatDate, parseLocalDate } from "@/utils/dateUtils";
import { genderKey } from "@/utils/genderKey";
import { validateIdDocument } from "@/utils/idDocuments";
import { formatSchoolYear } from "@/utils/schoolYear.ts";
import { validationMessages as msg, validateNif, validatePhone } from "@/utils/validation";
import { ActivitySelectionsField } from "./ActivitySelectionsField";
import { AthleteFieldsGrid } from "./AthleteFieldsGrid";
import { buildEnrollmentRequest, type EnrollmentFormFields } from "./buildEnrollmentRequest";
import { EnrollmentDeleteDialog } from "./EnrollmentDeleteDialog";
import type { SelectionEntry } from "./useSelections";

interface EnrollmentFormProps {
	season: string;
	enrollment: EnrollmentSubmissionAdmin;
	/** Back to the list, after going back or deleting; the list reloads to show any edits. */
	onClose: () => void;
}

/** The saved enrolment as form fields. Selection ids are stable so an unchanged draft is not dirty. */
function toFields(e: EnrollmentSubmissionAdmin): EnrollmentFormFields {
	return {
		athleteName: e.athlete.name,
		birthDate: e.athlete.birthDate,
		gender: e.athlete.gender,
		schoolYear: e.athlete.schoolYear ?? "",
		athleteNif: e.athlete.nif ?? "",
		athleteCc: e.athlete.cc ?? "",
		athleteIdDocumentType: e.athlete.idDocumentType ?? "CITIZEN_CARD",
		address: e.athlete.address ?? "",
		zipCode: e.athlete.zipCode ?? "",
		city: e.athlete.city ?? "",
		athletePhone: e.athlete.phone ?? "",
		height: e.athlete.height?.toString() ?? "",
		weight: e.athlete.weight?.toString() ?? "",
		isCaldinhasStudent: e.athlete.isCaldinhasStudent ?? false,
		parentName: e.parentName,
		parentEmail: e.parentEmail,
		parentPhone: e.parentPhone ?? "",
		parentNif: e.parentNif ?? "",
		parentCc: e.parentCc ?? "",
		parentIdDocumentType: e.parentIdDocumentType ?? "CITIZEN_CARD",
		parentCcValidity: e.parentCcValidity ?? "",
		relation: e.parentRelation,
		whatsAppConsent: e.whatsAppConsent,
		selections: e.selections.map((s, i) => ({ id: `saved-${i}`, sport: s.sport, level: s.level })),
		isCoachChild: e.isCoachChild,
		observations: e.observations ?? "",
	};
}

/** The documents as saved: an unchanged CC is not held to the check digit. */
function documentsOnFile(e: EnrollmentSubmissionAdmin) {
	return {
		athlete: e.athlete.cc
			? { type: e.athlete.idDocumentType ?? ("CITIZEN_CARD" as const), number: e.athlete.cc }
			: null,
		parent: e.parentCc
			? { type: e.parentIdDocumentType ?? ("CITIZEN_CARD" as const), number: e.parentCc }
			: null,
	};
}

/** A required field left empty, or a filled one in the wrong format. */
function hasErrors(f: EnrollmentFormFields, saved: EnrollmentSubmissionAdmin): boolean {
	const onFile = documentsOnFile(saved);
	const required = [f.athleteName, f.birthDate, f.gender, f.parentName, f.parentEmail, f.relation];
	const formats: [string, (v: string) => boolean][] = [
		[f.athletePhone, validatePhone],
		[f.athleteNif, validateNif],
		[f.athleteCc, (v) => validateIdDocument(f.athleteIdDocumentType, v, onFile.athlete)],
		[f.parentPhone, validatePhone],
		[f.parentNif, validateNif],
		[f.parentCc, (v) => validateIdDocument(f.parentIdDocumentType, v, onFile.parent)],
	];
	return (
		required.some((v) => !v.trim()) ||
		formats.some(([v, valid]) => v && !valid(v)) ||
		f.selections.some((s) => !s.sport || !s.level)
	);
}

/**
 * An activity enrolment, one section at a time: each section's Editar opens its fields in an
 * EditDialog, and every save sends the whole enrolment with that section changed.
 */
export function EnrollmentForm({ season, enrollment, onClose }: Readonly<EnrollmentFormProps>) {
	const [current, setCurrent] = useState(enrollment);
	const [showDeleteDialog, setShowDeleteDialog] = useState(false);
	const [error, setError] = useState<string | null>(null);
	const [editError, setEditError] = useState<string | null>(null);
	const [sports, setSports] = useState<string[]>([]);
	const [levelsBySport, setLevelsBySport] = useState<Record<string, string[]>>({});

	const fields = useMemo(() => toFields(current), [current]);
	const athlete = useSectionEdit(fields);
	const parent = useSectionEdit(fields);
	const activities = useSectionEdit(fields);
	const extra = useSectionEdit(fields);

	const { activities: activityGroups } = useActivityGroups();
	// Only the levels the athlete may join (eligible, or one up); a level already chosen stays.
	const openLevelsBySport = useMemo(() => {
		if (!current.athlete.birthDate) return levelsBySport;
		const who = {
			birthYear: parseLocalDate(current.athlete.birthDate).getFullYear(),
			schoolYear: current.athlete.schoolYear ?? "",
		};
		const chosen = new Set(current.selections.map((s) => `${s.sport}|${s.level}`));
		return Object.fromEntries(
			Object.entries(levelsBySport).map(([sport, levels]) => {
				const open = new Set(levelsOpenToAdmin(activityGroups, sport, who));
				return [
					sport,
					levels.filter((level) => open.has(level) || chosen.has(`${sport}|${level}`)),
				];
			}),
		);
	}, [levelsBySport, activityGroups, current]);

	useEffect(() => {
		fetchSports().then(setSports).catch(reportRequestFailure);
	}, []);

	function loadLevels(sport: string) {
		if (!sport || levelsBySport[sport]) return;
		fetchLevelsBySport(sport)
			.then((levels) => setLevelsBySport((prev) => ({ ...prev, [sport]: levels })))
			.catch(reportRequestFailure);
	}

	// Pre-load levels for sports already present in the enrollment
	// biome-ignore lint/correctness/useExhaustiveDependencies: load once per saved selection list
	useEffect(() => {
		for (const sport of new Set(current.selections.map((s) => s.sport))) loadLevels(sport);
	}, [current.selections]);

	async function handleDelete() {
		try {
			await deleteAdminEnrollment(current.id);
			onClose();
		} catch (err) {
			setError(
				err instanceof Error
					? err.message
					: t("common.errorGeneric", { action: t("common.errorActions.delete") }),
			);
			setShowDeleteDialog(false);
		}
	}

	/** Saves one section's draft; the dialog closes when this resolves true. */
	async function saveDraft(draft: EnrollmentFormFields | null): Promise<boolean> {
		if (!draft) return false;
		if (hasErrors(draft, current)) {
			setEditError(msg.formHasErrors);
			return false;
		}
		setEditError(null);
		try {
			setCurrent(await updateAdminEnrollment(current.id, buildEnrollmentRequest(draft)));
			return true;
		} catch (err) {
			setEditError(
				err instanceof Error
					? err.message
					: t("common.errorGeneric", { action: t("common.errorActions.save") }),
			);
			return false;
		}
	}

	/** The props every section's EditDialog shares. */
	function dialogProps(
		section: ReturnType<typeof useSectionEdit<EnrollmentFormFields>>,
		title: string,
	) {
		return {
			open: section.isOpen,
			title: t("common.editSection", { section: title.toLowerCase() }),
			dirty: section.dirty,
			error: editError,
			maxWidth: "max-w-2xl",
			onSave: () => saveDraft(section.draft),
			onClose: () => {
				section.close();
				setEditError(null);
			},
		};
	}

	const athleteTitle = t("admin.enrollments.form.sectionAthlete");
	const parentTitle = t("admin.enrollments.form.sectionParent");
	const activitiesTitle = t("admin.enrollments.form.sectionActivities");
	const extraTitle = t("admin.enrollments.form.sectionExtra");

	return (
		<AdminDetailPage
			backLabel={t("admin.enrollments.backToEnrollments")}
			onBack={onClose}
			title={current.athlete.name}
			subtitle={[
				current.athlete.gender === "M" ? t("data.genders.M") : t("data.genders.F"),
				formatDate(current.athlete.birthDate),
				formatSchoolYear(current.athlete.schoolYear) || t("admin.enrollments.noSchoolYear"),
			].join(" · ")}
			onDelete={() => setShowDeleteDialog(true)}
			error={error}
		>
			<p className="-mt-4 mb-6 text-xs text-text-light">
				{t("admin.enrollments.enrolledAt", { date: formatDate(current.createdAt), season })}
			</p>

			<DetailSection title={athleteTitle} onEdit={athlete.open}>
				<AthleteFields fields={fields} />
			</DetailSection>

			<DetailSection title={parentTitle} onEdit={parent.open}>
				<ParentFields fields={fields} />
			</DetailSection>

			<DetailSection title={activitiesTitle} onEdit={activities.open}>
				<div className="flex flex-wrap gap-2">
					{fields.selections.map((selection) => (
						<span
							key={selection.id}
							className="rounded bg-primary/10 px-2 py-1 text-sm font-medium text-primary"
						>
							{selection.sport} — {selection.level}
						</span>
					))}
				</div>
			</DetailSection>

			<DetailSection title={extraTitle} onEdit={extra.open}>
				<ExtraFields fields={fields} />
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

			<EditDialog {...dialogProps(athlete, athleteTitle)}>
				{athlete.draft && (
					<AthleteFields
						fields={athlete.draft}
						onChange={athlete.setDraft}
						onFile={documentsOnFile(current)}
					/>
				)}
			</EditDialog>
			<EditDialog {...dialogProps(parent, parentTitle)}>
				{parent.draft && (
					<ParentFields
						fields={parent.draft}
						onChange={parent.setDraft}
						onFile={documentsOnFile(current)}
					/>
				)}
			</EditDialog>
			<EditDialog {...dialogProps(activities, activitiesTitle)}>
				{activities.draft && (
					<SelectionsEditor
						fields={activities.draft}
						onChange={activities.setDraft}
						sports={sports}
						levelsBySport={openLevelsBySport}
						onSportChosen={loadLevels}
					/>
				)}
			</EditDialog>
			<EditDialog {...dialogProps(extra, extraTitle)}>
				{extra.draft && <ExtraFields fields={extra.draft} onChange={extra.setDraft} />}
			</EditDialog>

			{showDeleteDialog && (
				<EnrollmentDeleteDialog
					enrollment={current}
					onConfirm={handleDelete}
					onCancel={() => setShowDeleteDialog(false)}
				/>
			)}
		</AdminDetailPage>
	);
}

interface SectionFieldsProps {
	fields: EnrollmentFormFields;
	/** Edits the fields; read-only when absent. */
	onChange?: (fields: EnrollmentFormFields) => void;
	/** The documents as saved: an unchanged CC is not held to the check digit. */
	onFile?: ReturnType<typeof documentsOnFile>;
}

function AthleteFields({ fields: f, onChange, onFile }: Readonly<SectionFieldsProps>) {
	const set = (patch: Partial<EnrollmentFormFields>) => onChange?.({ ...f, ...patch });
	return (
		<AthleteFieldsGrid
			athleteName={f.athleteName}
			birthDate={f.birthDate}
			gender={f.gender}
			schoolYear={f.schoolYear}
			athletePhone={f.athletePhone}
			athleteNif={f.athleteNif}
			athleteCc={f.athleteCc}
			athleteIdDocumentType={f.athleteIdDocumentType}
			athleteDocumentOnFile={onFile?.athlete}
			address={f.address}
			zipCode={f.zipCode}
			city={f.city}
			height={f.height}
			weight={f.weight}
			isCaldinhasStudent={f.isCaldinhasStudent}
			editing={onChange !== undefined}
			inDialog={onChange !== undefined}
			onAthleteName={(athleteName) => set({ athleteName })}
			onBirthDate={(birthDate) => set({ birthDate })}
			onGender={(gender) => set({ gender })}
			onSchoolYear={(schoolYear) => set({ schoolYear })}
			onAthletePhone={(athletePhone) => set({ athletePhone })}
			onAthleteNif={(athleteNif) => set({ athleteNif })}
			onAthleteCc={(athleteCc) => set({ athleteCc })}
			onAthleteIdDocumentType={(athleteIdDocumentType) => set({ athleteIdDocumentType })}
			onAddress={(address) => set({ address })}
			onZipCode={(zipCode) => set({ zipCode })}
			onCity={(city) => set({ city })}
			onHeight={(height) => set({ height })}
			onWeight={(weight) => set({ weight })}
			onIsCaldinhasStudent={(isCaldinhasStudent) => set({ isCaldinhasStudent })}
		/>
	);
}

function ParentFields({ fields: f, onChange, onFile }: Readonly<SectionFieldsProps>) {
	const editing = onChange !== undefined;
	const set = (patch: Partial<EnrollmentFormFields>) => onChange?.({ ...f, ...patch });
	return (
		<div className={`grid grid-cols-1 gap-4 sm:grid-cols-2 ${editing ? "" : "lg:grid-cols-3"}`}>
			<Field
				label={t("admin.shared.fieldLabels.name")}
				value={f.parentName}
				editing={editing}
				onChange={(parentName) => set({ parentName })}
				required
			/>
			<Field
				label={t("admin.shared.fieldLabels.email")}
				value={f.parentEmail}
				type="email"
				editing={editing}
				onChange={(parentEmail) => set({ parentEmail })}
				required
			/>
			<Field
				label={t("admin.shared.fieldLabels.phone")}
				value={f.parentPhone}
				editing={editing}
				onChange={(parentPhone) => set({ parentPhone })}
				maxLength={9}
				digitsOnly
				validate={validatePhone}
				errorMessage={msg.invalidPhone}
			/>
			<SelectField
				label={t("admin.shared.fieldLabels.relationAlt")}
				value={f.relation}
				options={RELATIONS.map((r) => ({ value: r.key, label: r.label }))}
				editing={editing}
				onChange={(relation) => set({ relation })}
				required
			/>
			<Field
				label={t("admin.shared.fieldLabels.nif")}
				value={f.parentNif}
				editing={editing}
				onChange={(parentNif) => set({ parentNif })}
				maxLength={9}
				digitsOnly
				validate={validateNif}
				errorMessage={msg.invalidNif}
			/>
			<IdDocumentFields
				name="parent-document"
				type={f.parentIdDocumentType}
				number={f.parentCc}
				onTypeChange={(parentIdDocumentType) => set({ parentIdDocumentType })}
				onNumberChange={(parentCc) => set({ parentCc })}
				original={onFile?.parent}
				editing={editing}
				typeClassName="sm:col-span-2"
			/>
			<Field
				label={t("components.idDocument.validityLabel")}
				value={f.parentCcValidity}
				editing={editing}
				onChange={(parentCcValidity) => set({ parentCcValidity })}
				type="date"
			/>
			<CheckboxField
				label={t("admin.shared.fieldLabels.whatsAppConsent")}
				checked={f.whatsAppConsent}
				editing={editing}
				onChange={(whatsAppConsent) => set({ whatsAppConsent })}
			/>
		</div>
	);
}

function ExtraFields({ fields: f, onChange }: Readonly<SectionFieldsProps>) {
	const editing = onChange !== undefined;
	const set = (patch: Partial<EnrollmentFormFields>) => onChange?.({ ...f, ...patch });
	return (
		<div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
			<div>
				{/* Shown, never edited: only a coach match or link decides the discount. */}
				<CheckboxField
					label={t(`gendered.${genderKey(f.gender)}.coachChild`)}
					checked={f.isCoachChild}
					editing={false}
					onChange={() => {}}
					info={{
						title: t(`gendered.${genderKey(f.gender)}.coachChild`),
						text: t("admin.parents.form.coachChildRule"),
					}}
				/>
			</div>
			<Field
				label={t("common.observations")}
				value={editing ? f.observations : f.observations || "—"}
				editing={editing}
				onChange={(observations) => set({ observations })}
			/>
		</div>
	);
}

function SelectionsEditor({
	fields: f,
	onChange,
	sports,
	levelsBySport,
	onSportChosen,
}: Readonly<{
	fields: EnrollmentFormFields;
	onChange: (fields: EnrollmentFormFields) => void;
	sports: string[];
	levelsBySport: Record<string, string[]>;
	onSportChosen: (sport: string) => void;
}>) {
	// The field fires two updates in a row (sport, then the cleared level): build on the latest.
	const latest = useRef(f.selections);
	latest.current = f.selections;
	const setSelections = (selections: SelectionEntry[]) => {
		latest.current = selections;
		onChange({ ...f, selections });
	};
	return (
		<ActivitySelectionsField
			selections={f.selections}
			sports={sports}
			levelsBySport={levelsBySport}
			onAdd={() =>
				setSelections([...latest.current, { id: crypto.randomUUID(), sport: "", level: "" }])
			}
			onRemove={(index) => setSelections(latest.current.filter((_, i) => i !== index))}
			onUpdate={(index, field, value) => {
				if (field === "sport") onSportChosen(value);
				setSelections(latest.current.map((s, i) => (i === index ? { ...s, [field]: value } : s)));
			}}
		/>
	);
}
