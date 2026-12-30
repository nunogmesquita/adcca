import { useState } from "react";
import { useNavigate } from "react-router";
import { createAdminColoniasEnrollment, fetchAdminColoniasEdition } from "@/api/adminColonias";
import type { AthleteSearchResult } from "@/api/client";
import type { ColoniasEdition } from "@/api/colonias";
import type { ParentSearchResult } from "@/api/parents";
import {
	AthleteTypeahead,
	Field,
	FormSection,
	ParentTypeahead,
	SelectField,
	TextAreaField,
} from "@/components/form";
import { SCHOOL_YEAR_OPTIONS } from "@/data/constants";
import { AdminEntityForm } from "@/features/admin/shared/AdminEntityForm";
import { NewCampBooking } from "@/features/admin/shared/NewCampBooking";
import { t } from "@/i18n";
import { yesterdayIso } from "@/utils/validation";

const LIST = "/admin/colonias";

export function CreateColoniasEnrollmentForm() {
	return (
		<NewCampBooking listPath={LIST} fetchEdition={(id) => fetchAdminColoniasEdition(id)}>
			{(edition) => <BookingForm edition={edition} />}
		</NewCampBooking>
	);
}

function BookingForm({ edition }: Readonly<{ edition: ColoniasEdition }>) {
	const navigate = useNavigate();
	const [isAthlete, setIsAthlete] = useState(true);
	const [athlete, setAthlete] = useState<AthleteSearchResult | null>(null);
	const [parent, setParent] = useState<ParentSearchResult | null>(null);
	/** A child who is not an athlete, as typed. */
	const [child, setChild] = useState({ childName: "", childBirthDate: "", schoolYear: "" });
	const [observations, setObservations] = useState("");

	const change = (typed: Partial<typeof child>) => setChild((now) => ({ ...now, ...typed }));

	function problem(): string | null {
		if (isAthlete) return athlete ? null : t("admin.colonias.form.athleteRequired");
		return parent ? null : t("admin.colonias.form.parentRequired");
	}

	async function create() {
		await createAdminColoniasEnrollment({
			editionId: edition.id,
			// An athlete's guardian and school year are on their record.
			...(isAthlete && athlete
				? { athleteId: athlete.id, childName: athlete.name, childBirthDate: athlete.birthDate }
				: { ...child, parentId: parent?.id, schoolYear: child.schoolYear || undefined }),
			observations: observations || undefined,
		});
		navigate(LIST);
	}

	return (
		<AdminEntityForm
			title={t("admin.colonias.form.title")}
			subtitle={edition.name}
			backLabel={t("admin.colonias.form.backLabel")}
			onBack={() => navigate(LIST)}
			check={problem}
			onSubmit={create}
			submitLabel={t("admin.colonias.form.submitLabel")}
			submitError={t("common.errorGeneric", {
				action: t("common.errorActions.createEnrollment"),
			})}
		>
			<FormSection title={t("admin.colonias.form.sectionType")}>
				<div className="flex gap-4">
					{[true, false].map((choice) => (
						<label key={String(choice)} className="flex cursor-pointer items-center gap-2 text-sm">
							<input
								type="radio"
								name="booking-type"
								checked={isAthlete === choice}
								onChange={() => setIsAthlete(choice)}
							/>
							<span>
								{choice
									? t("admin.colonias.form.typeAthlete")
									: t("admin.colonias.form.typeNonAthlete")}
							</span>
						</label>
					))}
				</div>
			</FormSection>

			{isAthlete ? (
				<FormSection title={t("admin.colonias.form.sectionAthlete")}>
					<AthleteTypeahead
						value={athlete}
						onSelect={setAthlete}
						onClear={() => setAthlete(null)}
					/>
				</FormSection>
			) : (
				<>
					<FormSection title={t("admin.colonias.form.sectionParent")}>
						<ParentTypeahead value={parent} onSelect={setParent} onClear={() => setParent(null)} />
					</FormSection>
					<FormSection title={t("admin.colonias.form.sectionChild")}>
						<div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
							<Field
								label={t("admin.shared.fieldLabels.name")}
								value={child.childName}
								onChange={(childName) => change({ childName })}
								required
							/>
							<Field
								label={t("admin.shared.fieldLabels.birthDate")}
								value={child.childBirthDate}
								type="date"
								onChange={(childBirthDate) => change({ childBirthDate })}
								max={yesterdayIso()}
								required
							/>
							<SelectField
								label={t("admin.shared.fieldLabels.schoolYear")}
								value={child.schoolYear}
								options={SCHOOL_YEAR_OPTIONS}
								onChange={(schoolYear) => change({ schoolYear })}
								nullable
							/>
						</div>
					</FormSection>
				</>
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
