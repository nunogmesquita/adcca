import type React from "react";
import { useEffect, useState } from "react";
import {
	deleteAdminEnrollment,
	type EnrollmentSubmissionAdmin,
	fetchSports,
	updateAdminEnrollment,
} from "@/api/admin.ts";
import { CheckboxField, Field, FormSection, SelectField } from "@/components/form";
import { Button } from "@/components/ui";
import { RELATIONS } from "@/data/constants.ts";
import { FormError } from "@/features/admin/shared/FormError";
import { t } from "@/i18n";
import { formatSchoolYear } from "@/utils/schoolYear.ts";
import {
	validationMessages as msg,
	validateCc,
	validateNif,
	validatePhone,
} from "@/utils/validation";
import { AthleteFieldsGrid } from "./AthleteFieldsGrid";
import { buildEnrollmentRequest } from "./buildEnrollmentRequest";
import { EnrollmentDeleteDialog } from "./EnrollmentDeleteDialog";
import { useSelections } from "./useSelections";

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
	const [parentName, setParentName] = useState(enrollment.parentName ?? "");
	const [parentEmail, setParentEmail] = useState(enrollment.parentEmail ?? "");
	const [parentPhone, setParentPhone] = useState("");
	const [parentNif, setParentNif] = useState("");
	const [parentCc, setParentCc] = useState("");
	const [parentCcValidity, setParentCcValidity] = useState("");
	const [relation, setRelation] = useState("PAI");
	const [whatsAppConsent, setWhatsAppConsent] = useState(false);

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
	const [hasSibling, setHasSibling] = useState(enrollment.hasSibling ?? false);
	const [isCoachChild, setIsCoachChild] = useState(enrollment.isCoachChild ?? false);
	const [observations, setObservations] = useState("");

	const [loading, setLoading] = useState(false);
	const [error, setError] = useState<string | null>(null);
	const [sports, setSports] = useState<string[]>([]);

	useEffect(() => {
		fetchSports()
			.then(setSports)
			.catch(() => {});
	}, []);

	async function handleDelete() {
		try {
			await deleteAdminEnrollment(enrollment.id);
			onSave();
		} catch (err) {
			setError(
				err instanceof Error
					? err.message
					: t("common.errorGeneric", { action: "eliminar inscrição" }),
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
		setParentName(enrollment.parentName ?? "");
		setParentEmail(enrollment.parentEmail ?? "");
		setHasSibling(enrollment.hasSibling ?? false);
		setIsCoachChild(enrollment.isCoachChild ?? false);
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
					: t("common.errorGeneric", { action: "guardar inscrição" }),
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
				<h1 className="text-2xl font-semibold text-gray-800">{enrollment.athlete.name}</h1>
				<p className="text-sm text-text-light mt-1">
					{enrollment.athlete.gender === "M" ? "Masculino" : "Feminino"} ·{" "}
					{new Date(enrollment.athlete.birthDate).toLocaleDateString("pt-PT")} ·{" "}
					{formatSchoolYear(enrollment.athlete.schoolYear) || t("admin.enrollments.noSchoolYear")}
				</p>
				<p className="text-xs text-text-light mt-1">
					Inscrito em {new Date(enrollment.createdAt).toLocaleDateString("pt-PT")} · Época: {season}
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
							label="Nome"
							value={parentName}
							editing={editing}
							onChange={setParentName}
							required
						/>
						<Field
							label="Email"
							value={parentEmail}
							type="email"
							editing={editing}
							onChange={setParentEmail}
							required
						/>
						<Field
							label="Contacto"
							value={parentPhone}
							editing={editing}
							onChange={setParentPhone}
							maxLength={9}
							digitsOnly
							validate={validatePhone}
							errorMessage={msg.invalidPhone}
						/>
						<SelectField
							label="Parentesco"
							value={relation}
							options={RELATIONS.map((r) => ({ value: r.key, label: r.label }))}
							editing={editing}
							onChange={setRelation}
							required
						/>
						<Field
							label="NIF"
							value={parentNif}
							editing={editing}
							onChange={setParentNif}
							maxLength={9}
							digitsOnly
							validate={validateNif}
							errorMessage={msg.invalidNif}
						/>
						<Field
							label="CC"
							value={parentCc}
							editing={editing}
							onChange={setParentCc}
							maxLength={13}
							validate={validateCc}
							errorMessage={msg.invalidCc}
						/>
						<Field
							label="Validade do CC"
							value={parentCcValidity}
							editing={editing}
							onChange={setParentCcValidity}
							type="date"
						/>
						<CheckboxField
							label="Consentimento WhatsApp"
							checked={whatsAppConsent}
							editing={editing}
							onChange={setWhatsAppConsent}
						/>
					</div>
				</FormSection>

				{/* Selections section */}
				<FormSection title={t("admin.enrollments.form.sectionActivities")}>
					{!editing ? (
						<div className="flex flex-wrap gap-2">
							{selections.map((sel) => (
								<span
									key={sel.id}
									className="rounded bg-primary/10 px-2 py-1 text-sm font-medium text-primary"
								>
									{sel.sport} — {sel.level}
								</span>
							))}
						</div>
					) : (
						<div className="space-y-3">
							{selections.map((sel, index) => (
								<div key={sel.id} className="flex items-end gap-3">
									<div className="flex-1">
										<SelectField
											label={t("admin.enrollments.form.sportLabel")}
											value={sel.sport}
											options={sports.map((s) => ({ value: s, label: s }))}
											onChange={(v) => {
												updateSelection(index, "sport", v);
												updateSelection(index, "level", "");
											}}
											placeholder={t("common.select")}
											required
										/>
									</div>
									<div className="flex-1">
										<Field
											label={t("admin.enrollments.form.levelLabel")}
											value={sel.level}
											onChange={(v) => updateSelection(index, "level", v)}
											required
										/>
									</div>
									{selections.length > 1 && (
										<button
											type="button"
											onClick={() => removeSelection(index)}
											className="mb-0.5 rounded border border-border px-2 py-1.5 text-xs text-primary hover:bg-bg-light cursor-pointer"
											title="Remover"
										>
											✕
										</button>
									)}
								</div>
							))}
							<button
								type="button"
								onClick={addSelection}
								className="rounded border border-border px-3 py-1.5 text-xs font-medium text-text hover:bg-bg-light cursor-pointer"
							>
								{t("admin.enrollments.form.addActivity")}
							</button>
						</div>
					)}
				</FormSection>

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
