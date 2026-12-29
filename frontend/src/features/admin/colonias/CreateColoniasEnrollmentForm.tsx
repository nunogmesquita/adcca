import type React from "react";
import { useCallback, useEffect, useState } from "react";
import { Navigate, useNavigate, useSearchParams } from "react-router";
import { createAdminColoniasEnrollment, fetchAdminColoniasEdition } from "@/api/adminColonias";
import {
	type AthleteListItem,
	fetchAthleteById,
	fetchAthletes,
	filterAthletesBySearch,
} from "@/api/athletes";
import type { ColoniasEdition } from "@/api/colonias";
import { fetchParents, type ParentListItem } from "@/api/parents";
import { Field, FormSection, SelectField } from "@/components/form";
import { LoadError, LoadingState, Typeahead, type TypeaheadItem } from "@/components/ui";
import { SCHOOL_YEAR_OPTIONS } from "@/data/constants";
import { AdminEntityForm } from "@/features/admin/shared/AdminEntityForm";
import { t } from "@/i18n";
import { errorMessage } from "@/utils/errorMessage";
import { matchesSearch as matchesWords } from "@/utils/nameSearch";
import { yesterdayIso } from "@/utils/validation";

export function CreateColoniasEnrollmentForm() {
	const navigate = useNavigate();
	const [searchParams] = useSearchParams();
	const editionId = searchParams.get("edition");

	const [edition, setEdition] = useState<ColoniasEdition | null>(null);
	const [athletes, setAthletes] = useState<AthleteListItem[]>([]);
	const [parents, setParents] = useState<ParentListItem[]>([]);

	// Form state
	const [isAthlete, setIsAthlete] = useState(true);
	const [selectedAthleteId, setSelectedAthleteId] = useState<string | null>(null);
	const [selectedParentId, setSelectedParentId] = useState<string | null>(null);
	const [childName, setChildName] = useState("");
	const [childBirthDate, setChildBirthDate] = useState("");
	const [schoolYear, setSchoolYear] = useState("");
	const [observations, setObservations] = useState("");

	// Resolved parent id from athlete
	const [resolvedParentId, setResolvedParentId] = useState<string | null>(null);

	const [loading, setLoading] = useState(false);
	const [error, setError] = useState<string | null>(null);

	const [loadFailed, setLoadFailed] = useState(false);
	const [attempt, setAttempt] = useState(0);

	// Load edition, athletes, parents; a failure shows a retry instead of an endless spinner.
	// biome-ignore lint/correctness/useExhaustiveDependencies: attempt re-runs the load
	useEffect(() => {
		setLoadFailed(false);
		const failed = () => setLoadFailed(true);
		if (editionId) {
			fetchAdminColoniasEdition(editionId).then(setEdition).catch(failed);
		}
		fetchAthletes().then(setAthletes).catch(failed);
		// Camp families too: an EE known only from an earlier camp can book again.
		Promise.all([fetchParents(), fetchParents(false, undefined, true)])
			.then(([club, camps]) => setParents([...club, ...camps]))
			.catch(failed);
	}, [editionId, attempt]);

	const selectedAthlete = selectedAthleteId
		? athletes.find((a) => a.id === selectedAthleteId)
		: null;

	const selectedParent = selectedParentId ? parents.find((p) => p.id === selectedParentId) : null;

	const athleteTypeaheadValue: TypeaheadItem | null = selectedAthlete
		? {
				id: selectedAthlete.id,
				label: selectedAthlete.name,
				sublabel: `${selectedAthlete.birthDate} · EE: ${selectedAthlete.parentName}`,
			}
		: null;

	const parentTypeaheadValue: TypeaheadItem | null = selectedParent
		? { id: selectedParent.id, label: selectedParent.name, sublabel: selectedParent.email }
		: null;

	const searchAthletesAsync = useCallback(
		async (query: string): Promise<TypeaheadItem[]> => {
			return filterAthletesBySearch(athletes, query).map((a) => ({
				id: a.id,
				label: a.name,
				sublabel: `${a.birthDate} · EE: ${a.parentName}`,
			}));
		},
		[athletes],
	);

	const searchParentsAsync = useCallback(
		async (query: string): Promise<TypeaheadItem[]> => {
			return parents
				.filter((p) => matchesWords(query, p.name, p.email))
				.slice(0, 10)
				.map((p) => ({ id: p.id, label: p.name, sublabel: p.email }));
		},
		[parents],
	);

	function handleAthleteSelect(item: TypeaheadItem) {
		const athlete = athletes.find((a) => a.id === item.id);
		if (!athlete) return;
		setSelectedAthleteId(athlete.id);
		setChildName(athlete.name);
		setChildBirthDate(athlete.birthDate);
		setSchoolYear(athlete.schoolYear ?? "");
		// Resolve parent from athlete detail
		fetchAthleteById(athlete.id).then((detail) => {
			setResolvedParentId(detail.parent.id);
		});
	}

	function handleAthleteClear() {
		setSelectedAthleteId(null);
		setResolvedParentId(null);
		setChildName("");
		setChildBirthDate("");
		setSchoolYear("");
	}

	function handleParentSelect(item: TypeaheadItem) {
		setSelectedParentId(item.id);
	}

	function handleParentClear() {
		setSelectedParentId(null);
	}

	async function handleSubmit(e: React.SyntheticEvent<HTMLFormElement, SubmitEvent>) {
		e.preventDefault();
		if (!editionId) return;

		const parentId = isAthlete ? resolvedParentId : selectedParentId;
		if (!parentId) {
			setError(t("admin.colonias.form.parentRequired"));
			return;
		}

		setLoading(true);
		setError(null);

		try {
			await createAdminColoniasEnrollment({
				editionId,
				parentId,
				athleteId: isAthlete ? (selectedAthleteId ?? undefined) : undefined,
				childName,
				childBirthDate,
				schoolYear: schoolYear || undefined,
				observations: observations || undefined,
			});
			navigate("/admin/colonias");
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
			onSubmit={handleSubmit}
			submitLabel={t("admin.colonias.form.submitLabel")}
			loading={loading}
			error={error}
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
								handleParentClear();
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
								handleAthleteClear();
							}}
						/>
						<span>{t("admin.colonias.form.typeNonAthlete")}</span>
					</label>
				</div>
			</FormSection>

			{/* Athlete picker */}
			{isAthlete && (
				<FormSection title={t("admin.colonias.form.sectionAthlete")}>
					<Typeahead
						placeholder={t("admin.colonias.form.athleteSearch")}
						onSearch={searchAthletesAsync}
						onSelect={handleAthleteSelect}
						value={athleteTypeaheadValue}
						onClear={handleAthleteClear}
						minChars={1}
					/>
				</FormSection>
			)}

			{/* Parent picker (non-athlete) */}
			{!isAthlete && (
				<FormSection title={t("admin.colonias.form.sectionParent")}>
					<Typeahead
						placeholder={t("admin.colonias.form.parentSearch")}
						onSearch={searchParentsAsync}
						onSelect={handleParentSelect}
						value={parentTypeaheadValue}
						onClear={handleParentClear}
						minChars={1}
					/>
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
