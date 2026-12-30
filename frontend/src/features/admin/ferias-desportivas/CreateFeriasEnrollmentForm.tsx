import { useState } from "react";
import { useNavigate } from "react-router";
import { createAdminFeriasEnrollment, fetchAdminFeriasEdition } from "@/api/adminFeriasDesportivas";
import type { AthleteSearchResult } from "@/api/client";
import type { FeriasDesportivasEdition } from "@/api/feriasDesportivas";
import {
	AthleteTypeahead,
	CheckboxField,
	EmailField,
	Field,
	FormSection,
	NifField,
	PhoneField,
	TextAreaField,
} from "@/components/form";
import { AdminEntityForm } from "@/features/admin/shared/AdminEntityForm";
import { NewCampBooking } from "@/features/admin/shared/NewCampBooking";
import { FeriasDayPicker } from "@/features/ferias-desportivas/components/FeriasDayPicker";
import { isFeriasAge } from "@/features/ferias-desportivas/feriasAge";
import { t } from "@/i18n";
import { genderKey } from "@/utils/genderKey";
import { yesterdayIso } from "@/utils/validation";

const LIST = "/admin/ferias-desportivas";

export function CreateFeriasEnrollmentForm() {
	return (
		<NewCampBooking listPath={LIST} fetchEdition={(id) => fetchAdminFeriasEdition(id)}>
			{(edition) => <BookingForm edition={edition} />}
		</NewCampBooking>
	);
}

/** A child who is not an athlete, and their EE, as typed. */
const EMPTY_CHILD = {
	childName: "",
	childBirthDate: "",
	childNif: "",
	parentName: "",
	parentEmail: "",
	parentPhone: "",
	educatorChild: false,
};

function BookingForm({ edition }: Readonly<{ edition: FeriasDesportivasEdition }>) {
	const navigate = useNavigate();
	const [isAdccaAthlete, setIsAdccaAthlete] = useState(false);
	const [athlete, setAthlete] = useState<AthleteSearchResult | null>(null);
	const [child, setChild] = useState(EMPTY_CHILD);
	const [selectedDays, setSelectedDays] = useState<string[]>([]);
	const [siblingDiscount, setSiblingDiscount] = useState(false);
	const [observations, setObservations] = useState("");

	const change = (typed: Partial<typeof EMPTY_CHILD>) => setChild((now) => ({ ...now, ...typed }));

	function problem(): string | null {
		if (isAdccaAthlete && !athlete) return t("admin.feriasDesportivas.form.athleteRequired");
		const birthDate = isAdccaAthlete ? athlete?.birthDate : child.childBirthDate;
		// The camps take children from 6 to 13: told here rather than by the server.
		if (birthDate && !isFeriasAge(birthDate, edition.startDate)) {
			return t("ferias.stepChildInfo.ageOutOfRange");
		}
		return selectedDays.length === 0 ? t("admin.feriasDesportivas.form.noDaysSelected") : null;
	}

	async function create() {
		await createAdminFeriasEnrollment({
			editionId: edition.id,
			isAdccaAthlete,
			// An athlete's NIF, guardian and educator answer are on their record.
			...(isAdccaAthlete && athlete
				? { athleteId: athlete.id, childName: athlete.name, childBirthDate: athlete.birthDate }
				: {
						// An EE already known by this email is reused, never overwritten.
						...child,
						childNif: child.childNif || undefined,
						parentPhone: child.parentPhone || undefined,
						educatorChild:
							edition.educatorDiscountPercent == null ? undefined : child.educatorChild,
					}),
			selectedDays,
			siblingDiscount,
			observations: observations || undefined,
		});
		navigate(LIST);
	}

	return (
		<AdminEntityForm
			title={t("admin.feriasDesportivas.form.title")}
			subtitle={edition.name}
			backLabel={t("admin.feriasDesportivas.form.backLabel")}
			onBack={() => navigate(LIST)}
			check={problem}
			onSubmit={create}
			submitLabel={t("admin.feriasDesportivas.form.submitLabel")}
			submitError={t("common.errorGeneric", {
				action: t("common.errorActions.createEnrollment"),
			})}
		>
			<FormSection title={t("admin.feriasDesportivas.form.sectionChild")}>
				<div className="mb-4">
					<CheckboxField
						label={t("admin.feriasDesportivas.form.isAdccaAthlete")}
						checked={isAdccaAthlete}
						onChange={setIsAdccaAthlete}
					/>
				</div>
				{isAdccaAthlete ? (
					<AthleteTypeahead
						value={athlete}
						onSelect={setAthlete}
						onClear={() => setAthlete(null)}
					/>
				) : (
					<div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
						<Field
							label={t("admin.feriasDesportivas.form.childName")}
							value={child.childName}
							onChange={(childName) => change({ childName })}
							required
						/>
						<Field
							label={t("admin.feriasDesportivas.form.childBirthDate")}
							value={child.childBirthDate}
							type="date"
							onChange={(childBirthDate) => change({ childBirthDate })}
							max={yesterdayIso()}
							required
						/>
						<NifField
							label={t("admin.feriasDesportivas.form.childNif")}
							value={child.childNif}
							onChange={(childNif) => change({ childNif })}
						/>
					</div>
				)}
			</FormSection>

			{!isAdccaAthlete && (
				<FormSection title={t("admin.feriasDesportivas.form.sectionParent")}>
					<div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3">
						<Field
							label={t("admin.feriasDesportivas.form.parentName")}
							value={child.parentName}
							onChange={(parentName) => change({ parentName })}
							required
						/>
						<EmailField
							label={t("admin.feriasDesportivas.form.parentEmail")}
							value={child.parentEmail}
							onChange={(parentEmail) => change({ parentEmail })}
							required
						/>
						<PhoneField
							label={t("admin.feriasDesportivas.form.parentPhone")}
							value={child.parentPhone}
							onChange={(parentPhone) => change({ parentPhone })}
						/>
					</div>
				</FormSection>
			)}

			{/* The same picker and pricing parents use. */}
			<FormSection title={t("admin.feriasDesportivas.form.sectionDays")}>
				<FeriasDayPicker
					edition={edition}
					isAdccaAthlete={isAdccaAthlete}
					selectedDays={selectedDays}
					setSelectedDays={setSelectedDays}
				/>
			</FormSection>

			{edition.educatorDiscountPercent != null && !isAdccaAthlete && (
				<FormSection title={t("admin.feriasDesportivas.form.sectionEducator")}>
					<CheckboxField
						label={t(`gendered.${genderKey(null)}.educatorChild`)}
						checked={child.educatorChild}
						onChange={(educatorChild) => change({ educatorChild })}
					/>
				</FormSection>
			)}

			{edition.siblingDiscountPercent != null && (
				<FormSection title={t("admin.feriasDesportivas.form.sectionSibling")}>
					<CheckboxField
						label={t("admin.feriasDesportivas.form.siblingDiscount", {
							percent: String(edition.siblingDiscountPercent),
						})}
						checked={siblingDiscount}
						onChange={setSiblingDiscount}
					/>
				</FormSection>
			)}

			<TextAreaField
				label={t("common.observations")}
				value={observations}
				onChange={setObservations}
				placeholder={t("common.optional")}
			/>
		</AdminEntityForm>
	);
}
