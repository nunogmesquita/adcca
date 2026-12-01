import type React from "react";
import { useCallback, useEffect, useState } from "react";
import { Navigate, useNavigate, useSearchParams } from "react-router";
import { createAdminFeriasEnrollment, fetchAdminFeriasEdition } from "@/api/adminFeriasDesportivas";
import { type AthleteListItem, fetchAthletes, filterAthletesBySearch } from "@/api/athletes";
import type { FeriasDesportivasEdition } from "@/api/feriasDesportivas";
import { CheckboxField, Field, FormSection } from "@/components/form";
import { YesNoField } from "@/components/form/YesNoField";
import { LoadError, LoadingState, Typeahead, type TypeaheadItem } from "@/components/ui";
import { AdminEntityForm } from "@/features/admin/shared/AdminEntityForm";
import { FeriasDayPicker } from "@/features/ferias-desportivas/components/FeriasDayPicker";
import { isFeriasAge } from "@/features/ferias-desportivas/feriasAge";
import { t } from "@/i18n";
import { validateNif, yesterdayIso } from "@/utils/validation";

export function CreateFeriasEnrollmentForm() {
	const navigate = useNavigate();
	const [searchParams] = useSearchParams();
	const editionId = searchParams.get("edition");

	const [edition, setEdition] = useState<FeriasDesportivasEdition | null>(null);
	const [athletes, setAthletes] = useState<AthleteListItem[]>([]);

	// Form state
	const [childName, setChildName] = useState("");
	const [childBirthDate, setChildBirthDate] = useState("");
	const [childNif, setChildNif] = useState("");
	const [isAdccaAthlete, setIsAdccaAthlete] = useState(false);
	const [selectedAthleteId, setSelectedAthleteId] = useState<string | null>(null);

	// Parent info (for non-athletes)
	const [parentName, setParentName] = useState("");
	const [parentEmail, setParentEmail] = useState("");
	const [parentPhone, setParentPhone] = useState("");

	const [selectedDays, setSelectedDays] = useState<string[]>([]);
	const [observations, setObservations] = useState("");
	const [siblingDiscount, setSiblingDiscount] = useState(false);
	const [educatorChild, setEducatorChild] = useState<boolean | null>(null);

	const [loading, setLoading] = useState(false);
	const [error, setError] = useState<string | null>(null);

	const [loadFailed, setLoadFailed] = useState(false);
	const [attempt, setAttempt] = useState(0);

	// Load edition and athletes; a failure shows a retry instead of an endless spinner.
	// biome-ignore lint/correctness/useExhaustiveDependencies: attempt re-runs the load
	useEffect(() => {
		setLoadFailed(false);
		if (editionId) {
			fetchAdminFeriasEdition(editionId)
				.then(setEdition)
				.catch(() => setLoadFailed(true));
		}
		fetchAthletes()
			.then(setAthletes)
			.catch(() => setLoadFailed(true));
	}, [editionId, attempt]);

	const selectedAthlete = selectedAthleteId
		? athletes.find((a) => a.id === selectedAthleteId)
		: null;

	const athleteTypeaheadValue: TypeaheadItem | null = selectedAthlete
		? {
				id: selectedAthlete.id,
				label: selectedAthlete.name,
				sublabel: `${selectedAthlete.birthDate} · EE: ${selectedAthlete.parentName}`,
			}
		: null;

	const searchAthletes = useCallback(
		async (query: string): Promise<TypeaheadItem[]> => {
			return filterAthletesBySearch(athletes, query).map((a) => ({
				id: a.id,
				label: a.name,
				sublabel: `${a.birthDate} · EE: ${a.parentName}`,
			}));
		},
		[athletes],
	);

	function handleAthleteSelect(item: TypeaheadItem) {
		const athlete = athletes.find((a) => a.id === item.id);
		if (!athlete) return;
		setSelectedAthleteId(athlete.id);
		setChildName(athlete.name);
		setChildBirthDate(athlete.birthDate);
	}

	function handleAthleteClear() {
		setSelectedAthleteId(null);
		setChildName("");
		setChildBirthDate("");
		setChildNif("");
	}

	async function handleSubmit(e: React.SyntheticEvent<HTMLFormElement, SubmitEvent>) {
		e.preventDefault();
		if (!editionId) return;
		if (isAdccaAthlete && !selectedAthleteId) {
			setError(t("admin.feriasDesportivas.form.athleteRequired"));
			return;
		}
		// The camps take children from 6 to 13: told here rather than by the server.
		if (edition && childBirthDate && !isFeriasAge(childBirthDate, edition.startDate)) {
			setError(t("ferias.stepChildInfo.ageOutOfRange"));
			return;
		}
		if (selectedDays.length === 0) {
			setError(t("admin.feriasDesportivas.form.noDaysSelected"));
			return;
		}
		if (edition?.educatorDiscountPercent != null && !isAdccaAthlete && educatorChild === null) {
			setError(t("admin.athletes.form.educatorChildRequired"));
			return;
		}
		setLoading(true);
		setError(null);

		try {
			await createAdminFeriasEnrollment({
				editionId,
				// An athlete is billed to their own guardian, whom the backend takes from the record.
				athleteId: selectedAthleteId ?? undefined,
				childName,
				childBirthDate,
				// Left empty for an athlete, whose NIF is on their record.
				childNif: childNif || undefined,
				isAdccaAthlete,
				selectedDays,
				observations: observations || undefined,
				siblingDiscount,
				// An athlete's answer is on their record.
				educatorChild: isAdccaAthlete ? undefined : educatorChild,
				// Anyone else's EE is the one typed in; an existing EE is reused, never overwritten.
				parentName: isAdccaAthlete ? undefined : parentName,
				parentEmail: isAdccaAthlete ? undefined : parentEmail,
				parentPhone: !isAdccaAthlete && parentPhone ? parentPhone : undefined,
			});
			navigate("/admin/ferias-desportivas");
		} catch (err) {
			setError(
				err instanceof Error
					? err.message
					: t("common.errorGeneric", { action: t("common.errorActions.createEnrollment") }),
			);
		} finally {
			setLoading(false);
		}
	}

	// Without an edition (a reload or a typed address) there is nothing to load: back to the list.
	if (!editionId) return <Navigate to="/admin/ferias-desportivas" replace />;

	if (!edition || loadFailed) {
		return (
			<div className="max-w-4xl">
				{loadFailed ? <LoadError onRetry={() => setAttempt((n) => n + 1)} /> : <LoadingState />}
			</div>
		);
	}

	return (
		<AdminEntityForm
			title={t("admin.feriasDesportivas.form.title")}
			subtitle={edition.name}
			backLabel={t("admin.feriasDesportivas.form.backLabel")}
			onBack={() => navigate("/admin/ferias-desportivas")}
			onSubmit={handleSubmit}
			submitLabel={t("admin.feriasDesportivas.form.submitLabel")}
			loading={loading}
			error={error}
		>
			{/* Child section */}
			<FormSection title={t("admin.feriasDesportivas.form.sectionChild")}>
				<div className="mb-4">
					<CheckboxField
						label={t("admin.feriasDesportivas.form.isAdccaAthlete")}
						checked={isAdccaAthlete}
						onChange={(v) => {
							setIsAdccaAthlete(v);
							if (!v) handleAthleteClear();
						}}
					/>
				</div>

				{isAdccaAthlete && (
					<Typeahead
						placeholder={t("admin.feriasDesportivas.form.athleteSearch")}
						onSearch={searchAthletes}
						onSelect={handleAthleteSelect}
						value={athleteTypeaheadValue}
						onClear={handleAthleteClear}
						minChars={1}
					/>
				)}
				{!isAdccaAthlete && (
					<div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
						<Field
							label={t("admin.feriasDesportivas.form.childName")}
							value={childName}
							onChange={setChildName}
							required
						/>
						<Field
							label={t("admin.feriasDesportivas.form.childBirthDate")}
							value={childBirthDate}
							type="date"
							onChange={setChildBirthDate}
							max={yesterdayIso()}
							required
						/>
						<Field
							label={t("admin.feriasDesportivas.form.childNif")}
							value={childNif}
							onChange={setChildNif}
							digitsOnly
							maxLength={9}
							validate={validateNif}
							errorMessage={t("enrollment.validation.invalidNif")}
						/>
					</div>
				)}
			</FormSection>

			{/* Parent section - only for non-athletes */}
			{!isAdccaAthlete && (
				<FormSection title={t("admin.feriasDesportivas.form.sectionParent")}>
					<div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3">
						<Field
							label={t("admin.feriasDesportivas.form.parentName")}
							value={parentName}
							onChange={setParentName}
							required
						/>
						<Field
							label={t("admin.feriasDesportivas.form.parentEmail")}
							value={parentEmail}
							type="email"
							onChange={setParentEmail}
							required
						/>
						<Field
							label={t("admin.feriasDesportivas.form.parentPhone")}
							value={parentPhone}
							onChange={setParentPhone}
						/>
					</div>
				</FormSection>
			)}

			{/* Days section: the same picker and pricing parents use */}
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
					<YesNoField
						question={t("enrollment.stepAthlete.educatorQuestion")}
						name="admin-ferias-educator"
						value={educatorChild}
						onChange={setEducatorChild}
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

			{/* Observations */}
			<FormSection title={t("admin.feriasDesportivas.form.observations")}>
				<textarea
					value={observations}
					onChange={(e) => setObservations(e.target.value)}
					className="form-input w-full"
					rows={3}
					placeholder={`${t("common.optional")}`}
				/>
			</FormSection>
		</AdminEntityForm>
	);
}
