import type React from "react";
import { useEffect, useMemo, useState } from "react";
import { fetchLevelsBySport, fetchSports } from "@/api/activities";
import { fetchAthleteById } from "@/api/athletes";
import type { Coach } from "@/api/coaches";
import { createAdminEnrollment } from "@/api/enrollments";
import {
	CheckboxField,
	CoachChildField,
	Field,
	FormSection,
	IdDocumentFields,
	SelectField,
} from "@/components/form";
import { Button } from "@/components/ui/Button";
import { reportRequestFailure } from "@/components/ui/ErrorToast";
import { RELATIONS } from "@/data/constants.ts";
import { AdminEntityForm } from "@/features/admin/shared/AdminEntityForm";
import { useActivityGroups } from "@/hooks/useActivityGroups";
import { t } from "@/i18n";
import { levelsOpenToAdmin, sportsOpenToAdmin } from "@/utils/activityEligibility";
import { parseLocalDate } from "@/utils/dateUtils";
import { errorMessage } from "@/utils/errorMessage";
import { type IdDocumentType, type IdDocumentValue, validateIdDocument } from "@/utils/idDocuments";
import { validationMessages as msg, validateNif, validatePhone } from "@/utils/validation";
import { ActivitySelectionsField } from "./ActivitySelectionsField";
import { AthleteFieldsGrid } from "./AthleteFieldsGrid";
import { buildEnrollmentRequest } from "./buildEnrollmentRequest";
import { type SelectionEntry, useSelections } from "./useSelections";

interface CreateEnrollmentFormProps {
	season: string;
	preselectedAthleteId?: string;
	onSave: () => void;
	onCancel: () => void;
}

export function CreateEnrollmentForm({
	season,
	preselectedAthleteId,
	onSave,
	onCancel,
}: Readonly<CreateEnrollmentFormProps>) {
	// Athlete fields
	const [athleteName, setAthleteName] = useState("");
	const [birthDate, setBirthDate] = useState("");
	const [gender, setGender] = useState("");
	const [schoolYear, setSchoolYear] = useState("");
	const [athleteNif, setAthleteNif] = useState("");
	const [athleteCc, setAthleteCc] = useState("");
	const [athleteIdDocumentType, setAthleteIdDocumentType] =
		useState<IdDocumentType>("CITIZEN_CARD");
	const [athleteDocumentOnFile, setAthleteDocumentOnFile] = useState<IdDocumentValue | null>(null);
	const [athleteCcValidity, setAthleteCcValidity] = useState("");
	const [address, setAddress] = useState("");
	const [zipCode, setZipCode] = useState("");
	const [city, setCity] = useState("");
	const [athletePhone, setAthletePhone] = useState("");
	const [height, setHeight] = useState("");
	const [weight, setWeight] = useState("");
	const [isCaldinhasStudent, setIsCaldinhasStudent] = useState(false);
	const [isEducatorChild, setIsEducatorChild] = useState(false);

	// Parent fields
	const [parentName, setParentName] = useState("");
	const [parentEmail, setParentEmail] = useState("");
	const [parentPhone, setParentPhone] = useState("");
	const [parentNif, setParentNif] = useState("");
	const [parentCc, setParentCc] = useState("");
	const [parentIdDocumentType, setParentIdDocumentType] = useState<IdDocumentType>("CITIZEN_CARD");
	const [parentDocumentOnFile, setParentDocumentOnFile] = useState<IdDocumentValue | null>(null);
	const [parentCcValidity, setParentCcValidity] = useState("");
	const [relation, setRelation] = useState("PAI");
	const [whatsAppConsent, setWhatsAppConsent] = useState(false);

	// Selections
	const { selections, addSelection, removeSelection, updateSelection } = useSelections();

	function handleSelectionUpdate(index: number, field: keyof SelectionEntry, value: string) {
		updateSelection(index, field, value);
		if (field === "sport" && value && !levelsBySport[value]) {
			fetchLevelsBySport(value)
				.then((levels) => setLevelsBySport((prev) => ({ ...prev, [value]: levels })))
				.catch(reportRequestFailure);
		}
	}

	// Submission flags
	const [coachParent, setCoachParent] = useState<Coach | null>(null);
	const [observations, setObservations] = useState("");
	const [imageConsent, setImageConsent] = useState(false);

	const [loading, setLoading] = useState(false);
	const [error, setError] = useState<string | null>(null);
	const [sports, setSports] = useState<string[]>([]);
	const [levelsBySport, setLevelsBySport] = useState<Record<string, string[]>>({});
	const [athletePreselected, setAthletePreselected] = useState(false);

	const { activities } = useActivityGroups();
	// Once the birth date is known, only the levels the athlete may join (eligible, or one up).
	const openLevelsBySport = useMemo(() => {
		if (!birthDate) return levelsBySport;
		const athlete = { birthYear: parseLocalDate(birthDate).getFullYear(), schoolYear };
		return Object.fromEntries(
			Object.entries(levelsBySport).map(([sport, levels]) => {
				const open = new Set(levelsOpenToAdmin(activities, sport, athlete));
				return [sport, levels.filter((level) => open.has(level))];
			}),
		);
	}, [levelsBySport, activities, birthDate, schoolYear]);
	// Likewise only the sports with such a level; a sport already picked stays, so its row keeps it.
	const openSports = useMemo(() => {
		if (!birthDate) return sports;
		const athlete = { birthYear: parseLocalDate(birthDate).getFullYear(), schoolYear };
		const picked = selections.map((s) => s.sport);
		return sportsOpenToAdmin(activities, sports, athlete, picked);
	}, [sports, selections, activities, birthDate, schoolYear]);

	useEffect(() => {
		fetchSports().then(setSports).catch(reportRequestFailure);
	}, []);

	// Pre-fill from athlete if preselectedAthleteId is provided
	useEffect(() => {
		if (!preselectedAthleteId) return;
		fetchAthleteById(preselectedAthleteId)
			.then((athlete) => {
				setAthleteName(athlete.name);
				setBirthDate(athlete.birthDate);
				setGender(athlete.gender);
				setSchoolYear(athlete.schoolYear ?? "");
				setAthleteNif(athlete.nif ?? "");
				setAthleteCc(athlete.cc ?? "");
				setAthleteIdDocumentType(athlete.idDocumentType ?? "CITIZEN_CARD");
				setAthleteDocumentOnFile(
					athlete.cc
						? { type: athlete.idDocumentType ?? "CITIZEN_CARD", number: athlete.cc }
						: null,
				);
				setAthleteCcValidity(athlete.ccValidity ?? "");
				setAddress(athlete.address ?? "");
				setZipCode(athlete.zipCode ?? "");
				setCity(athlete.city ?? "");
				setAthletePhone(athlete.phone ?? "");
				setHeight(athlete.height ? String(athlete.height) : "");
				setWeight(athlete.weight ? String(athlete.weight) : "");
				setIsCaldinhasStudent(athlete.isCaldinhasStudent);
				setIsEducatorChild(athlete.isEducatorChild ?? false);
				// Parent
				setParentName(athlete.parent.name);
				setParentEmail(athlete.parent.email);
				setParentPhone(athlete.parent.phone ?? "");
				setParentNif(athlete.parent.nif ?? "");
				setParentCc(athlete.parent.cc ?? "");
				setParentIdDocumentType(athlete.parent.idDocumentType ?? "CITIZEN_CARD");
				setParentDocumentOnFile(
					athlete.parent.cc
						? { type: athlete.parent.idDocumentType ?? "CITIZEN_CARD", number: athlete.parent.cc }
						: null,
				);
				setParentCcValidity(athlete.parent.ccValidity ?? "");
				setRelation(athlete.parent.relation);
				setWhatsAppConsent(athlete.parent.whatsAppConsent);
				setAthletePreselected(true);
			})
			.catch(() => {
				setError(t("admin.enrollments.form.athleteLoadError"));
			});
	}, [preselectedAthleteId]);

	function hasValidationErrors(): boolean {
		const checks: [string, (v: string) => boolean][] = [
			[athletePhone, validatePhone],
			[athleteNif, validateNif],
			[athleteCc, (v) => validateIdDocument(athleteIdDocumentType, v, athleteDocumentOnFile)],
			[parentPhone, validatePhone],
			[parentNif, validateNif],
			[parentCc, (v) => validateIdDocument(parentIdDocumentType, v, parentDocumentOnFile)],
		];
		return checks.some(([value, validate]) => value && !validate(value));
	}

	async function handleSubmit(e: React.SyntheticEvent<HTMLFormElement, SubmitEvent>) {
		e.preventDefault();
		if (hasValidationErrors()) {
			setError(msg.formHasErrors);
			return;
		}
		setLoading(true);
		setError(null);

		const request = buildEnrollmentRequest({
			athleteName,
			birthDate,
			gender,
			schoolYear,
			athleteNif,
			athleteCc,
			athleteIdDocumentType,
			athleteCcValidity,
			address,
			zipCode,
			city,
			athletePhone,
			height,
			weight,
			isCaldinhasStudent,
			isEducatorChild,
			parentName,
			parentEmail,
			parentPhone,
			parentNif,
			parentCc,
			parentIdDocumentType,
			parentCcValidity,
			relation,
			whatsAppConsent,
			selections,
			// The coach link decides the discount; this only notes it on the submission. An existing
			// athlete's link is managed on their page, not here.
			isCoachChild: !athletePreselected && coachParent != null,
			coachId: athletePreselected ? undefined : coachParent?.id,
			observations,
			imageConsent,
			athleteId: athletePreselected ? preselectedAthleteId : undefined,
		});

		try {
			await createAdminEnrollment(request, season);
			onSave();
		} catch (err) {
			setError(
				errorMessage(
					err,
					t("common.errorGeneric", { action: t("common.errorActions.createEnrollment") }),
				),
			);
		} finally {
			setLoading(false);
		}
	}

	return (
		<AdminEntityForm
			title={t("admin.enrollments.createTitle")}
			subtitle={t("admin.activities.season", { season })}
			backLabel={t("admin.enrollments.backToEnrollments")}
			onBack={onCancel}
			onSubmit={handleSubmit}
			submitLabel={t("admin.enrollments.submitLabel")}
			loading={loading}
			error={error}
		>
			{/* Athlete section */}
			<FormSection title={t("admin.enrollments.form.sectionAthlete")}>
				{athletePreselected && (
					<div className="mb-3 flex items-center justify-between">
						<p className="text-xs text-text-light">
							{t("admin.enrollments.form.athletePreselected")}
						</p>
						<Button onClick={() => setAthletePreselected(false)} variant="link" size="sm">
							{t("admin.enrollments.form.athleteChange")}
						</Button>
					</div>
				)}
				<AthleteFieldsGrid
					athleteName={athleteName}
					birthDate={birthDate}
					gender={gender}
					schoolYear={schoolYear}
					athletePhone={athletePhone}
					athleteNif={athleteNif}
					athleteCc={athleteCc}
					athleteIdDocumentType={athleteIdDocumentType}
					athleteDocumentOnFile={athleteDocumentOnFile}
					athleteCcValidity={athleteCcValidity}
					address={address}
					zipCode={zipCode}
					city={city}
					height={height}
					weight={weight}
					isCaldinhasStudent={isCaldinhasStudent}
					editing={!athletePreselected}
					onAthleteName={setAthleteName}
					onBirthDate={setBirthDate}
					onGender={setGender}
					onSchoolYear={setSchoolYear}
					onAthletePhone={setAthletePhone}
					onAthleteNif={setAthleteNif}
					onAthleteCc={setAthleteCc}
					onAthleteIdDocumentType={setAthleteIdDocumentType}
					onAthleteCcValidity={setAthleteCcValidity}
					onAddress={setAddress}
					onZipCode={setZipCode}
					onCity={setCity}
					onHeight={setHeight}
					onWeight={setWeight}
					onIsCaldinhasStudent={setIsCaldinhasStudent}
					isEducatorChild={isEducatorChild}
					onIsEducatorChild={setIsEducatorChild}
				/>
			</FormSection>

			{/* Parent section */}
			<FormSection title={t("admin.enrollments.form.sectionParent")}>
				<div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3">
					<Field
						label={t("admin.shared.fieldLabels.name")}
						value={parentName}
						editing={!athletePreselected}
						onChange={setParentName}
						required
					/>
					<Field
						label={t("admin.shared.fieldLabels.email")}
						value={parentEmail}
						type="email"
						editing={!athletePreselected}
						onChange={setParentEmail}
						required
					/>
					<Field
						label={t("admin.shared.fieldLabels.phone")}
						value={parentPhone}
						editing={!athletePreselected}
						onChange={setParentPhone}
						maxLength={9}
						digitsOnly
						validate={validatePhone}
						errorMessage={msg.invalidPhone}
						required
					/>
					<SelectField
						label={t("admin.shared.fieldLabels.relationAlt")}
						value={relation}
						options={RELATIONS.map((r) => ({ value: r.key, label: r.label }))}
						editing={!athletePreselected}
						onChange={setRelation}
						required
					/>
					<Field
						label={t("admin.shared.fieldLabels.nif")}
						value={parentNif}
						editing={!athletePreselected}
						onChange={setParentNif}
						maxLength={9}
						digitsOnly
						validate={validateNif}
						errorMessage={msg.invalidNif}
					/>
					<IdDocumentFields
						name="parent-document"
						type={parentIdDocumentType}
						number={parentCc}
						onTypeChange={setParentIdDocumentType}
						onNumberChange={setParentCc}
						original={parentDocumentOnFile}
						editing={!athletePreselected}
						typeClassName="sm:col-span-2 lg:col-span-3"
					/>
					<Field
						label={t("components.idDocument.validityLabel")}
						value={parentCcValidity}
						type="date"
						editing={!athletePreselected}
						onChange={setParentCcValidity}
					/>
					<CheckboxField
						label={t("admin.shared.fieldLabels.whatsAppConsent")}
						checked={whatsAppConsent}
						editing={!athletePreselected}
						onChange={setWhatsAppConsent}
					/>
				</div>
			</FormSection>

			<FormSection title={t("admin.enrollments.form.sectionActivities")}>
				<ActivitySelectionsField
					selections={selections}
					sports={openSports}
					levelsBySport={openLevelsBySport}
					onAdd={addSelection}
					onRemove={removeSelection}
					onUpdate={handleSelectionUpdate}
				/>
			</FormSection>

			{/* Flags */}
			<FormSection title={t("admin.enrollments.form.sectionExtra")}>
				{/* Belongs to the athlete, not the enrolment: only asked when this form creates one. */}
				<div className="space-y-4">
					{!athletePreselected && (
						<CoachChildField gender={gender} coach={coachParent} onChange={setCoachParent} />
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
