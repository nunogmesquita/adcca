import type React from "react";
import { useEffect, useState } from "react";
import {
	deleteAdminEnrollment,
	type EnrollmentSubmissionAdmin,
	fetchLevelsBySport,
	fetchSports,
	updateAdminEnrollment,
} from "@/api/admin.ts";
import { CheckboxField, Field, FormSection, SelectField } from "@/components/form";
import { Button } from "@/components/ui";
import { RELATIONS } from "@/data/constants.ts";
import { FormError } from "@/features/admin/shared/FormError";
import { t } from "@/i18n";
import { formatDate } from "@/utils/dateUtils";
import { formatSchoolYear } from "@/utils/schoolYear.ts";
import {
	validationMessages as msg,
	validateCc,
	validateNif,
	validatePhone,
} from "@/utils/validation";
import { ActivitySelectionsField } from "./ActivitySelectionsField";
import { AthleteFieldsGrid } from "./AthleteFieldsGrid";
import { buildEnrollmentRequest } from "./buildEnrollmentRequest";
import { EnrollmentDeleteDialog } from "./EnrollmentDeleteDialog";
import { type SelectionEntry, useSelections } from "./useSelections";

interface EnrollmentFormProps {
	season: string;
	enrollment: EnrollmentSubmissionAdmin;
	onSave: () => void;
	onCancel: () => void;
}

export function EnrollmentForm({
	season,
	enrollment,
	onSave,
	onCancel,
}: Readonly<EnrollmentFormProps>) {
	const [editing, setEditing] = useState(false);
	const [showDeleteDialog, setShowDeleteDialog] = useState(false);

	// Athlete fields
	const [athleteName, setAthleteName] = useState(enrollment.athlete.name);
	const [birthDate, setBirthDate] = useState(enrollment.athlete.birthDate);
	const [gender, setGender] = useState(enrollment.athlete.gender);
	const [schoolYear, setSchoolYear] = useState(enrollment.athlete.schoolYear ?? "");
	const [athleteNif, setAthleteNif] = useState(enrollment.athlete.nif ?? "");
	const [athleteCc, setAthleteCc] = useState(enrollment.athlete.cc ?? "");
	const [athleteNiss, setAthleteNiss] = useState(enrollment.athlete.niss ?? "");
	const [healthNumber, setHealthNumber] = useState(enrollment.athlete.healthNumber ?? "");
	const [address, setAddress] = useState(enrollment.athlete.address ?? "");
	const [zipCode, setZipCode] = useState(enrollment.athlete.zipCode ?? "");
	const [city, setCity] = useState(enrollment.athlete.city ?? "");
	const [athletePhone, setAthletePhone] = useState(enrollment.athlete.phone ?? "");
	const [height, setHeight] = useState(enrollment.athlete.height?.toString() ?? "");
	const [weight, setWeight] = useState(enrollment.athlete.weight?.toString() ?? "");
	const [isCaldinhasStudent, setIsCaldinhasStudent] = useState(
		enrollment.athlete.isCaldinhasStudent ?? false,
	);

	// Parent fields
	const [parentName, setParentName] = useState(enrollment.parentName);
	const [parentEmail, setParentEmail] = useState(enrollment.parentEmail);
	const [parentPhone, setParentPhone] = useState(enrollment.parentPhone ?? "");
	const [parentNif, setParentNif] = useState(enrollment.parentNif ?? "");
	const [parentCc, setParentCc] = useState(enrollment.parentCc ?? "");
	const [parentCcValidity, setParentCcValidity] = useState(enrollment.parentCcValidity ?? "");
	const [relation, setRelation] = useState(enrollment.parentRelation);
	const [whatsAppConsent, setWhatsAppConsent] = useState(enrollment.whatsAppConsent);

	// Selections
	const { selections, setSelections, addSelection, removeSelection, updateSelection } =
		useSelections(
			enrollment.selections.map((s) => ({
				id: crypto.randomUUID(),
				sport: s.sport,
				level: s.level,
			})),
		);

	// Submission flags
	const [hasSibling, setHasSibling] = useState(enrollment.hasSibling);
	const [isCoachChild, setIsCoachChild] = useState(enrollment.isCoachChild);
	const [observations, setObservations] = useState(enrollment.observations ?? "");

	const [loading, setLoading] = useState(false);
	const [error, setError] = useState<string | null>(null);
	const [sports, setSports] = useState<string[]>([]);
	const [levelsBySport, setLevelsBySport] = useState<Record<string, string[]>>({});

	useEffect(() => {
		fetchSports()
			.then(setSports)
			.catch(() => {});
	}, []);

	// Pre-load levels for sports already present in the enrollment
	useEffect(() => {
		const uniqueSports = [...new Set(enrollment.selections.map((s) => s.sport))];
		for (const sport of uniqueSports) {
			fetchLevelsBySport(sport)
				.then((levels) => setLevelsBySport((prev) => ({ ...prev, [sport]: levels })))
				.catch(() => {});
		}
	}, [enrollment.selections]);

	function handleSelectionUpdate(index: number, field: keyof SelectionEntry, value: string) {
		updateSelection(index, field, value);
		if (field === "sport" && value && !levelsBySport[value]) {
			fetchLevelsBySport(value)
				.then((levels) => setLevelsBySport((prev) => ({ ...prev, [value]: levels })))
				.catch(() => {});
		}
	}

	async function handleDelete() {
		try {
			await deleteAdminEnrollment(enrollment.id);
			onSave();
		} catch (err) {
			setError(
				err instanceof Error
					? err.message
					: t("common.errorGeneric", { action: t("common.errorActions.delete") }),
			);
			setShowDeleteDialog(false);
		}
	}

	function resetFields() {
		setAthleteName(enrollment.athlete.name);
		setBirthDate(enrollment.athlete.birthDate);
		setGender(enrollment.athlete.gender);
		setSchoolYear(enrollment.athlete.schoolYear ?? "");
		setAthleteNif(enrollment.athlete.nif ?? "");
		setAthleteCc(enrollment.athlete.cc ?? "");
		setAthleteNiss(enrollment.athlete.niss ?? "");
		setHealthNumber(enrollment.athlete.healthNumber ?? "");
		setAddress(enrollment.athlete.address ?? "");
		setZipCode(enrollment.athlete.zipCode ?? "");
		setCity(enrollment.athlete.city ?? "");
		setAthletePhone(enrollment.athlete.phone ?? "");
		setHeight(enrollment.athlete.height?.toString() ?? "");
		setWeight(enrollment.athlete.weight?.toString() ?? "");
		setIsCaldinhasStudent(enrollment.athlete.isCaldinhasStudent ?? false);
		setParentName(enrollment.parentName);
		setParentEmail(enrollment.parentEmail);
		setParentPhone(enrollment.parentPhone ?? "");
		setParentNif(enrollment.parentNif ?? "");
		setParentCc(enrollment.parentCc ?? "");
		setParentCcValidity(enrollment.parentCcValidity ?? "");
		setRelation(enrollment.parentRelation);
		setWhatsAppConsent(enrollment.whatsAppConsent);
		setHasSibling(enrollment.hasSibling);
		setIsCoachChild(enrollment.isCoachChild);
		setObservations(enrollment.observations ?? "");
		setSelections(
			enrollment.selections.map((s) => ({
				id: crypto.randomUUID(),
				sport: s.sport,
				level: s.level,
			})),
		);
	}

	function handleCancelEdit() {
		resetFields();
		setEditing(false);
		setError(null);
	}

	async function handleSubmit(e: React.SyntheticEvent<HTMLFormElement, SubmitEvent>) {
		e.preventDefault();
		setLoading(true);
		setError(null);

		const request = buildEnrollmentRequest({
			athleteName,
			birthDate,
			gender,
			schoolYear,
			athleteNif,
			athleteCc,
			athleteNiss,
			healthNumber,
			address,
			zipCode,
			city,
			athletePhone,
			height,
			weight,
			isCaldinhasStudent,
			parentName,
			parentEmail,
			parentPhone,
			parentNif,
			parentCc,
			parentCcValidity,
			relation,
			whatsAppConsent,
			selections,
			hasSibling,
			isCoachChild,
			observations,
		});

		try {
			await updateAdminEnrollment(enrollment.id, request);
			onSave();
		} catch (err) {
			setError(
				err instanceof Error
					? err.message
					: t("common.errorGeneric", { action: t("common.errorActions.save") }),
			);
		} finally {
			setLoading(false);
		}
	}

	return (
		<div className="max-w-4xl">
			{/* Back + Actions */}
			<div className="flex items-center justify-between mb-6">
				{editing ? (
					<Button variant="ghost" onClick={handleCancelEdit}>
						← {t("common.cancelEdit")}
					</Button>
				) : (
					<Button variant="ghost" onClick={onCancel}>
						← {t("admin.enrollments.backToEnrollments")}
					</Button>
				)}
				{!editing ? (
					<div className="flex gap-2">
						<Button onClick={() => setEditing(true)}>{t("common.edit")}</Button>
						<Button variant="danger" onClick={() => setShowDeleteDialog(true)}>
							{t("common.delete")}
						</Button>
					</div>
				) : (
					<Button
						type="submit"
						form="enrollment-form"
						loading={loading}
						loadingText={t("common.saving")}
					>
						{t("common.save")}
					</Button>
				)}
			</div>

			{/* Header */}
			<div className="mb-8">
				<h1 className="text-2xl font-semibold text-on-surface">{enrollment.athlete.name}</h1>
				<p className="text-sm text-text-light mt-1">
					{enrollment.athlete.gender === "M" ? t("data.genders.M") : t("data.genders.F")} ·{" "}
					{formatDate(enrollment.athlete.birthDate)} ·{" "}
					{formatSchoolYear(enrollment.athlete.schoolYear) || t("admin.enrollments.noSchoolYear")}
				</p>
				<p className="text-xs text-text-light mt-1">
					{t("admin.enrollments.enrolledAt", {
						date: new Date(enrollment.createdAt).toLocaleDateString("pt-PT"),
						season,
					})}
				</p>
			</div>

			<FormError message={error} />

			<form id="enrollment-form" onSubmit={handleSubmit} className="space-y-8">
				{/* Athlete section */}
				<FormSection title={t("admin.enrollments.form.sectionAthlete")}>
					<AthleteFieldsGrid
						athleteName={athleteName}
						birthDate={birthDate}
						gender={gender}
						schoolYear={schoolYear}
						athletePhone={athletePhone}
						athleteNif={athleteNif}
						athleteCc={athleteCc}
						athleteNiss={athleteNiss}
						healthNumber={healthNumber}
						address={address}
						zipCode={zipCode}
						city={city}
						height={height}
						weight={weight}
						isCaldinhasStudent={isCaldinhasStudent}
						editing={editing}
						onAthleteName={setAthleteName}
						onBirthDate={setBirthDate}
						onGender={setGender}
						onSchoolYear={setSchoolYear}
						onAthletePhone={setAthletePhone}
						onAthleteNif={setAthleteNif}
						onAthleteCc={setAthleteCc}
						onAthleteNiss={setAthleteNiss}
						onHealthNumber={setHealthNumber}
						onAddress={setAddress}
						onZipCode={setZipCode}
						onCity={setCity}
						onHeight={setHeight}
						onWeight={setWeight}
						onIsCaldinhasStudent={setIsCaldinhasStudent}
					/>
				</FormSection>

				{/* Parent section */}
				<FormSection title={t("admin.enrollments.form.sectionParent")}>
					<div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3">
						<Field
							label={t("admin.shared.fieldLabels.name")}
							value={parentName}
							editing={editing}
							onChange={setParentName}
							required
						/>
						<Field
							label={t("admin.shared.fieldLabels.email")}
							value={parentEmail}
							type="email"
							editing={editing}
							onChange={setParentEmail}
							required
						/>
						<Field
							label={t("admin.shared.fieldLabels.phone")}
							value={parentPhone}
							editing={editing}
							onChange={setParentPhone}
							maxLength={9}
							digitsOnly
							validate={validatePhone}
							errorMessage={msg.invalidPhone}
						/>
						<SelectField
							label={t("admin.shared.fieldLabels.relationAlt")}
							value={relation}
							options={RELATIONS.map((r) => ({ value: r.key, label: r.label }))}
							editing={editing}
							onChange={setRelation}
							required
						/>
						<Field
							label={t("admin.shared.fieldLabels.nif")}
							value={parentNif}
							editing={editing}
							onChange={setParentNif}
							maxLength={9}
							digitsOnly
							validate={validateNif}
							errorMessage={msg.invalidNif}
						/>
						<Field
							label={t("admin.shared.fieldLabels.cc")}
							value={parentCc}
							editing={editing}
							onChange={setParentCc}
							maxLength={13}
							validate={validateCc}
							errorMessage={msg.invalidCc}
						/>
						<Field
							label={t("admin.shared.fieldLabels.ccValidity")}
							value={parentCcValidity}
							editing={editing}
							onChange={setParentCcValidity}
							type="date"
						/>
						<CheckboxField
							label={t("admin.shared.fieldLabels.whatsAppConsent")}
							checked={whatsAppConsent}
							editing={editing}
							onChange={setWhatsAppConsent}
						/>
					</div>
				</FormSection>

				<ActivitySelectionsField
					selections={selections}
					sports={sports}
					levelsBySport={levelsBySport}
					editing={editing}
					onAdd={addSelection}
					onRemove={removeSelection}
					onUpdate={handleSelectionUpdate}
				/>

				{/* Flags */}
				<FormSection title={t("admin.enrollments.form.sectionExtra")}>
					<div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3">
						<CheckboxField
							label={t("admin.enrollments.form.hasSibling")}
							checked={hasSibling}
							editing={editing}
							onChange={setHasSibling}
						/>
						<CheckboxField
							label={t("admin.enrollments.form.isCoachChild")}
							checked={isCoachChild}
							editing={editing}
							onChange={setIsCoachChild}
						/>
					</div>
					{editing && (
						<div className="mt-4">
							<Field
								label={t("common.observations")}
								value={observations}
								onChange={setObservations}
							/>
						</div>
					)}
				</FormSection>
			</form>

			{showDeleteDialog && (
				<EnrollmentDeleteDialog
					enrollment={enrollment}
					onConfirm={handleDelete}
					onCancel={() => setShowDeleteDialog(false)}
				/>
			)}
		</div>
	);
}
