import { useEffect, useState } from "react";
import { Navigate, useNavigate, useSearchParams } from "react-router";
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
} from "@/components/form";
import { LoadError, LoadingState } from "@/components/ui";
import { SCHOOL_YEAR_OPTIONS } from "@/data/constants";
import { AdminEntityForm } from "@/features/admin/shared/AdminEntityForm";
import { t } from "@/i18n";
import { yesterdayIso } from "@/utils/validation";

export function CreateColoniasEnrollmentForm() {
	const navigate = useNavigate();
	const [searchParams] = useSearchParams();
	const editionId = searchParams.get("edition");

	const [edition, setEdition] = useState<ColoniasEdition | null>(null);

	// Form state
	const [isAthlete, setIsAthlete] = useState(true);
	const [athlete, setAthlete] = useState<AthleteSearchResult | null>(null);
	const [parent, setParent] = useState<ParentSearchResult | null>(null);
	const [childName, setChildName] = useState("");
	const [childBirthDate, setChildBirthDate] = useState("");
	const [schoolYear, setSchoolYear] = useState("");
	const [observations, setObservations] = useState("");

	const [loadFailed, setLoadFailed] = useState(false);
	const [attempt, setAttempt] = useState(0);

	// Load the edition; a failure shows a retry instead of an endless spinner.
	// biome-ignore lint/correctness/useExhaustiveDependencies: attempt re-runs the load
	useEffect(() => {
		setLoadFailed(false);
		if (editionId) {
			fetchAdminColoniasEdition(editionId)
				.then(setEdition)
				.catch(() => setLoadFailed(true));
		}
	}, [editionId, attempt]);

	function pickAthlete(picked: AthleteSearchResult | null) {
		setAthlete(picked);
		setChildName(picked?.name ?? "");
		setChildBirthDate(picked?.birthDate ?? "");
		setSchoolYear("");
	}

	function problem(): string | null {
		if (isAthlete) return athlete ? null : t("admin.colonias.form.athleteRequired");
		return parent ? null : t("admin.colonias.form.parentRequired");
	}

	async function create(editionId: string) {
		await createAdminColoniasEnrollment({
			editionId,
			// An athlete is billed to their own guardian, whom the backend takes from the record.
			parentId: parent?.id,
			athleteId: athlete?.id,
			childName,
			childBirthDate,
			schoolYear: schoolYear || undefined,
			observations: observations || undefined,
		});
		navigate("/admin/colonias");
	}

	// Without an edition (a reload or a typed address) there is nothing to load: back to the list.
	if (!editionId) return <Navigate to="/admin/colonias" replace />;

	if (!edition || loadFailed) {
		return (
			<div className="max-w-4xl">
				{loadFailed ? <LoadError onRetry={() => setAttempt((n) => n + 1)} /> : <LoadingState />}
			</div>
		);
	}

	return (
		<AdminEntityForm
			title={t("admin.colonias.form.title")}
			subtitle={edition.name}
			backLabel={t("admin.colonias.form.backLabel")}
			onBack={() => navigate("/admin/colonias")}
			check={problem}
			onSubmit={() => create(editionId)}
			submitLabel={t("admin.colonias.form.submitLabel")}
			submitError={t("common.errorGeneric", {
				action: t("common.errorActions.createEnrollment"),
			})}
		>
			{/* Mode toggle */}
			<FormSection title={t("admin.colonias.form.sectionType")}>
				<div className="flex gap-4">
					<label className="flex items-center gap-2 text-sm cursor-pointer">
						<input
							type="radio"
							checked={isAthlete}
							onChange={() => {
								setIsAthlete(true);
								setParent(null);
							}}
						/>
						<span>{t("admin.colonias.form.typeAthlete")}</span>
					</label>
					<label className="flex items-center gap-2 text-sm cursor-pointer">
						<input
							type="radio"
							checked={!isAthlete}
							onChange={() => {
								setIsAthlete(false);
								pickAthlete(null);
							}}
						/>
						<span>{t("admin.colonias.form.typeNonAthlete")}</span>
					</label>
				</div>
			</FormSection>

			{/* Athlete picker */}
			{isAthlete && (
				<FormSection title={t("admin.colonias.form.sectionAthlete")}>
					<AthleteTypeahead
						value={athlete}
						onSelect={pickAthlete}
						onClear={() => pickAthlete(null)}
					/>
				</FormSection>
			)}

			{/* Parent picker (non-athlete) */}
			{!isAthlete && (
				<FormSection title={t("admin.colonias.form.sectionParent")}>
					<ParentTypeahead value={parent} onSelect={setParent} onClear={() => setParent(null)} />
				</FormSection>
			)}

			{/* Child info (for non-athlete or override) */}
			{!isAthlete && (
				<FormSection title={t("admin.colonias.form.sectionChild")}>
					<div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
						<Field
							label={t("admin.shared.fieldLabels.name")}
							value={childName}
							onChange={setChildName}
							required
						/>
						<Field
							label={t("admin.shared.fieldLabels.birthDate")}
							value={childBirthDate}
							type="date"
							onChange={setChildBirthDate}
							max={yesterdayIso()}
							required
						/>
						<SelectField
							label={t("admin.shared.fieldLabels.schoolYear")}
							value={schoolYear}
							options={SCHOOL_YEAR_OPTIONS}
							onChange={setSchoolYear}
							nullable
						/>
					</div>
				</FormSection>
			)}

			{/* Observations */}
			<FormSection title={t("admin.colonias.form.sectionObservations")}>
				<textarea
					value={observations}
					onChange={(e) => setObservations(e.target.value)}
					className="form-input w-full"
					rows={3}
					placeholder={t("admin.colonias.form.observationsPlaceholder")}
				/>
			</FormSection>
		</AdminEntityForm>
	);
}
