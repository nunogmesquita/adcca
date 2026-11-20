import type React from "react";
import { useState } from "react";
import { createAthlete } from "@/api/admin.ts";
import type { AthleteSearchResult } from "@/api/client";
import type { Coach } from "@/api/coaches";
import type { ParentSearchResult } from "@/api/parents";
import {
	AthleteTypeahead,
	CheckboxField,
	CoachChildField,
	Field,
	FileField,
	FormSection,
	ParentTypeahead,
	SelectField,
} from "@/components/form";
import { Alert, Avatar, ICONS, Icon } from "@/components/ui";
import { RELATIONS, SCHOOL_YEARS } from "@/data/constants.ts";
import { AdminEntityForm } from "@/features/admin/shared/AdminEntityForm";
import { uploadStagedDocuments } from "@/features/admin/shared/uploadStagedDocuments";
import { useAthleteForm } from "@/hooks/useAthleteForm.ts";
import { t } from "@/i18n";
import { formatDate } from "@/utils/dateUtils";
import { initials } from "@/utils/initials";
import {
	CC_MAX_LENGTH,
	validationMessages as msg,
	validateCc,
	validateEmail,
	validateNif,
	validatePhone,
	validateZipCode,
	yesterdayIso,
} from "@/utils/validation";

type ParentMode = "create" | "link";

interface SiblingEntry {
	id: string;
	name: string;
	birthDate: string;
	photoUrl?: string | null;
}

interface CreateAthleteFormProps {
	onSave: (id: string) => void;
	onCancel: () => void;
}

export function CreateAthleteForm({ onSave, onCancel }: Readonly<CreateAthleteFormProps>) {
	const {
		name,
		setName,
		birthDate,
		setBirthDate,
		gender,
		setGender,
		schoolYear,
		setSchoolYear,
		phone,
		setPhone,
		nif,
		setNif,
		cc,
		setCc,
		ccValidity,
		setCcValidity,
		address,
		setAddress,
		zipCode,
		setZipCode,
		city,
		setCity,
		height,
		setHeight,
		weight,
		setWeight,
		isCaldinhasStudent,
		setIsCaldinhasStudent,
	} = useAthleteForm();

	// Parent mode
	const [parentMode, setParentMode] = useState<ParentMode>("create");
	const [selectedParent, setSelectedParent] = useState<ParentSearchResult | null>(null);

	// Parent (create mode)
	const [parentName, setParentName] = useState("");
	const [parentEmail, setParentEmail] = useState("");
	const [parentPhone, setParentPhone] = useState("");
	const [parentNif, setParentNif] = useState("");
	const [parentCc, setParentCc] = useState("");
	const [parentCcValidity, setParentCcValidity] = useState("");
	const [relation, setRelation] = useState("PAI");
	const [whatsAppConsent, setWhatsAppConsent] = useState(false);

	// Documents, sent once the records exist
	const [athleteCcFile, setAthleteCcFile] = useState<File | undefined>();
	const [parentCcFile, setParentCcFile] = useState<File | undefined>();
	const [created, setCreated] = useState<{ id: string; failed: string[] } | null>(null);

	// Siblings
	const [selectedSiblings, setSelectedSiblings] = useState<SiblingEntry[]>([]);
	const [coachParent, setCoachParent] = useState<Coach | null>(null);

	const [loading, setLoading] = useState(false);
	const [error, setError] = useState<string | null>(null);

	function hasValidationErrors(): boolean {
		const checks: [string, (v: string) => boolean][] = [
			[phone, validatePhone],
			[nif, validateNif],
			[cc, validateCc],
			[zipCode, validateZipCode],
		];

		// Only validate parent fields in create mode
		if (parentMode === "create") {
			checks.push(
				[parentEmail, validateEmail],
				[parentPhone, validatePhone],
				[parentNif, validateNif],
			);
		}

		return checks.some(([value, validate]) => value && !validate(value));
	}

	async function handleSubmit(e: React.SyntheticEvent<HTMLFormElement, SubmitEvent>) {
		e.preventDefault();
		// The athlete exists but a CC did not go up: the button now opens them instead.
		if (created) {
			onSave(created.id);
			return;
		}
		if (hasValidationErrors()) {
			setError(msg.formHasErrors);
			return;
		}

		// Validate parent selection in link mode
		if (parentMode === "link" && !selectedParent) {
			setError(t("admin.athletes.form.parentRequired"));
			return;
		}

		setLoading(true);
		setError(null);
		try {
			const athlete = await createAthlete({
				name,
				birthDate,
				gender,
				schoolYear: schoolYear || null,
				nif: nif || null,
				cc: cc || null,
				ccValidity: ccValidity || null,
				address: address || null,
				zipCode: zipCode || null,
				city: city || null,
				phone: phone || null,
				height: height ? Number(height) : null,
				weight: weight ? Number(weight) : null,
				isCaldinhasStudent: isCaldinhasStudent ?? false,
				parentId: parentMode === "link" ? selectedParent?.id : undefined,
				parent:
					parentMode === "create"
						? {
								name: parentName,
								email: parentEmail,
								phone: parentPhone || null,
								nif: parentNif || null,
								cc: parentCc || null,
								ccValidity: parentCcValidity || null,
								relation,
								whatsAppConsent,
							}
						: undefined,
				siblingIds: selectedSiblings.length > 0 ? selectedSiblings.map((s) => s.id) : undefined,
				coachId: coachParent?.id,
			});
			const failed = await uploadCcFiles(athlete.id, athlete.parent.id);
			if (failed.length === 0) onSave(athlete.id);
			else setCreated({ id: athlete.id, failed });
		} catch (err) {
			setError(
				err instanceof Error
					? err.message
					: t("common.errorGeneric", { action: t("common.errorActions.create") }),
			);
		} finally {
			setLoading(false);
		}
	}

	/** Returns the labels of the documents that did not go through. */
	async function uploadCcFiles(athleteId: string, parentId: string): Promise<string[]> {
		const failed: string[] = [];
		if (athleteCcFile) {
			const problems = await uploadStagedDocuments("ATHLETE", athleteId, {
				CITIZEN_CARD: athleteCcFile,
			});
			if (problems.length > 0) failed.push(t("admin.shared.stagedCc.athlete"));
		}
		// Only a guardian created here: an upload would replace the CC of an existing one.
		if (parentMode === "create" && parentCcFile) {
			const problems = await uploadStagedDocuments("PARENT", parentId, {
				CITIZEN_CARD: parentCcFile,
			});
			if (problems.length > 0) failed.push(t("admin.shared.stagedCc.parent"));
		}
		return failed;
	}

	function handleParentModeChange(mode: ParentMode) {
		setParentMode(mode);
		if (mode === "link") setParentCcFile(undefined);
		if (mode === "create") {
			setSelectedParent(null);
			setSelectedSiblings([]);
		}
	}

	function handleParentSelect(parent: ParentSearchResult) {
		setSelectedParent(parent);
		// Auto-suggest parent's athletes as siblings
		if (parent.athletes.length > 0) {
			setSelectedSiblings(
				parent.athletes.map((a) => ({
					id: a.id,
					name: a.name,
					birthDate: a.birthDate,
					photoUrl: a.photoUrl,
				})),
			);
		}
	}

	function handleParentClear() {
		setSelectedParent(null);
		setSelectedSiblings([]);
	}

	function addSibling(sibling: SiblingEntry) {
		if (!selectedSiblings.some((s) => s.id === sibling.id)) {
			setSelectedSiblings((prev) => [...prev, sibling]);
		}
	}

	function removeSibling(id: string) {
		setSelectedSiblings((prev) => prev.filter((s) => s.id !== id));
	}

	function handleSiblingSelect(athlete: AthleteSearchResult) {
		addSibling({
			id: athlete.id,
			name: athlete.name,
			birthDate: athlete.birthDate,
			photoUrl: athlete.photoUrl,
		});
	}

	const relationLabel = RELATIONS.find((r) => r.key === selectedParent?.relation)?.label ?? "";

	return (
		<AdminEntityForm
			title={t("admin.athletes.form.title")}
			backLabel={t("admin.athletes.backToList")}
			onBack={onCancel}
			onSubmit={handleSubmit}
			submitLabel={
				created ? t("admin.shared.stagedCc.openRecord") : t("admin.athletes.form.createBtn")
			}
			loading={loading}
			error={error}
		>
			{created && (
				<Alert tone="warning" className="mb-6">
					{t("admin.shared.stagedCc.partialFailure", { documents: created.failed.join(", ") })}
				</Alert>
			)}
			<fieldset disabled={created !== null} className={created ? "opacity-60" : ""}>
				<FormSection title={t("admin.shared.sectionLabels.athlete")}>
					<div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
						<Field
							label={t("admin.shared.fieldLabels.name")}
							value={name}
							onChange={setName}
							required
						/>
						<Field
							label={t("admin.shared.fieldLabels.birthDate")}
							value={birthDate}
							type="date"
							onChange={setBirthDate}
							max={yesterdayIso()}
							required
						/>
						<SelectField
							label={t("admin.shared.fieldLabels.gender")}
							value={gender}
							options={[
								{ value: "M", label: t("data.genders.M") },
								{ value: "F", label: t("data.genders.F") },
							]}
							onChange={setGender}
							placeholder={t("admin.shared.fieldLabels.selectPlaceholder")}
							required
						/>
						<SelectField
							label={t("admin.shared.fieldLabels.schoolYear")}
							value={schoolYear}
							options={SCHOOL_YEARS.map((sy) => ({ value: sy.key, label: sy.label }))}
							onChange={setSchoolYear}
							placeholder={t("admin.shared.fieldLabels.selectPlaceholder")}
						/>
						<Field
							label={t("admin.shared.fieldLabels.phone")}
							value={phone}
							onChange={setPhone}
							maxLength={9}
							digitsOnly
							validate={validatePhone}
							errorMessage={msg.invalidPhone}
						/>
						<Field
							label={t("admin.shared.fieldLabels.nif")}
							value={nif}
							onChange={setNif}
							maxLength={9}
							digitsOnly
							validate={validateNif}
							errorMessage={msg.invalidNif}
						/>
						<Field
							label={t("admin.shared.fieldLabels.cc")}
							value={cc}
							onChange={setCc}
							maxLength={CC_MAX_LENGTH}
							validate={validateCc}
							errorMessage={msg.invalidCc}
						/>
						<Field
							label={t("admin.shared.fieldLabels.ccValidity")}
							value={ccValidity}
							type="date"
							onChange={setCcValidity}
						/>
						<Field
							label={t("admin.shared.fieldLabels.address")}
							value={address}
							onChange={setAddress}
							colSpan={2}
						/>
						<Field
							label={t("admin.shared.fieldLabels.zipCode")}
							value={zipCode}
							onChange={setZipCode}
							zipCode
							validate={validateZipCode}
							errorMessage={msg.invalidZipCode}
						/>
						<Field label={t("admin.shared.fieldLabels.city")} value={city} onChange={setCity} />
						<Field
							label={t("admin.shared.fieldLabels.height")}
							value={height}
							type="number"
							onChange={setHeight}
						/>
						<Field
							label={t("admin.shared.fieldLabels.weight")}
							value={weight}
							type="number"
							onChange={setWeight}
						/>
					</div>
					<div className="mt-4">
						<CheckboxField
							label={t("admin.shared.fieldLabels.caldinhasStudent")}
							checked={isCaldinhasStudent ?? false}
							onChange={setIsCaldinhasStudent}
						/>
					</div>
				</FormSection>

				<FormSection title={t("admin.shared.sectionLabels.parent")}>
					{/* Mode toggle */}
					<div className="mb-4 flex gap-2">
						<button
							type="button"
							onClick={() => handleParentModeChange("create")}
							className={`rounded-lg px-3 py-1.5 text-sm font-medium transition cursor-pointer ${
								parentMode === "create"
									? "bg-primary text-white"
									: "bg-bg-light text-text-light hover:bg-surface-container-high"
							}`}
						>
							{t("admin.athletes.form.parentCreate")}
						</button>
						<button
							type="button"
							onClick={() => handleParentModeChange("link")}
							className={`rounded-lg px-3 py-1.5 text-sm font-medium transition cursor-pointer ${
								parentMode === "link"
									? "bg-primary text-white"
									: "bg-bg-light text-text-light hover:bg-surface-container-high"
							}`}
						>
							{t("admin.athletes.form.parentLink")}
						</button>
					</div>

					{parentMode === "create" && (
						<div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
							<Field
								label={t("admin.shared.fieldLabels.name")}
								value={parentName}
								onChange={setParentName}
								required
							/>
							<Field
								label={t("admin.shared.fieldLabels.email")}
								value={parentEmail}
								type="email"
								onChange={setParentEmail}
								validate={validateEmail}
								errorMessage={msg.invalidEmail}
								required
							/>
							<Field
								label={t("admin.shared.fieldLabels.phone")}
								value={parentPhone}
								onChange={setParentPhone}
								maxLength={9}
								digitsOnly
								validate={validatePhone}
								errorMessage={msg.invalidPhone}
							/>
							<SelectField
								label={t("admin.shared.fieldLabels.relation")}
								value={relation}
								options={RELATIONS.map((r) => ({ value: r.key, label: r.label }))}
								onChange={setRelation}
								required
							/>
							<Field
								label={t("admin.shared.fieldLabels.nif")}
								value={parentNif}
								onChange={setParentNif}
								maxLength={9}
								digitsOnly
								validate={validateNif}
								errorMessage={msg.invalidNif}
							/>
							<Field
								label={t("admin.shared.fieldLabels.cc")}
								value={parentCc}
								onChange={setParentCc}
								maxLength={CC_MAX_LENGTH}
							/>
							<Field
								label={t("admin.shared.fieldLabels.ccValidity")}
								value={parentCcValidity}
								type="date"
								onChange={setParentCcValidity}
							/>
						</div>
					)}
					{parentMode === "create" && (
						<div className="mt-4">
							<CheckboxField
								label={t("admin.shared.fieldLabels.whatsAppConsent")}
								checked={whatsAppConsent}
								onChange={setWhatsAppConsent}
							/>
						</div>
					)}
					{parentMode === "link" && (
						<div className="space-y-4">
							<ParentTypeahead
								onSelect={handleParentSelect}
								value={selectedParent}
								onClear={handleParentClear}
							/>

							{selectedParent && (
								<div className="rounded-lg border border-border bg-bg-light p-4">
									<div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3 text-sm">
										<div>
											<span className="text-text-light">{t("admin.shared.fieldLabels.name")}:</span>{" "}
											<span className="font-medium">{selectedParent.name}</span>
										</div>
										<div>
											<span className="text-text-light">
												{t("admin.shared.fieldLabels.email")}:
											</span>{" "}
											<span className="font-medium">{selectedParent.email}</span>
										</div>
										{selectedParent.phone && (
											<div>
												<span className="text-text-light">
													{t("admin.shared.fieldLabels.phone")}:
												</span>{" "}
												<span className="font-medium">{selectedParent.phone}</span>
											</div>
										)}
										<div>
											<span className="text-text-light">
												{t("admin.shared.fieldLabels.relation")}:
											</span>{" "}
											<span className="font-medium">{relationLabel}</span>
										</div>
										{selectedParent.athleteNames.length > 0 && (
											<div className="sm:col-span-2">
												<span className="text-text-light">{t("common.panel.athletes")}:</span>{" "}
												<span className="font-medium">
													{selectedParent.athleteNames.join(", ")}
												</span>
											</div>
										)}
									</div>
									<a
										href={`/admin/encarregados-educacao/${selectedParent.id}`}
										target="_blank"
										rel="noopener noreferrer"
										className="mt-3 inline-block text-xs text-primary hover:underline"
									>
										{t("admin.athletes.form.viewParentDetail")}
										<Icon name={ICONS.openExternal} size={14} className="ml-1 align-middle" />
									</a>
								</div>
							)}
						</div>
					)}
				</FormSection>

				<FormSection title={t("admin.shared.sectionLabels.documents")}>
					<div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
						<FileField
							compact
							kind="document"
							label={t("admin.shared.stagedCc.athlete")}
							file={athleteCcFile}
							disabled={created !== null}
							onPick={setAthleteCcFile}
							onRemove={() => setAthleteCcFile(undefined)}
						/>
						{/* Only a guardian created here: an upload would replace an existing one's CC. */}
						{parentMode === "create" && (
							<FileField
								compact
								kind="document"
								label={t("admin.shared.stagedCc.parent")}
								file={parentCcFile}
								disabled={created !== null}
								onPick={setParentCcFile}
								onRemove={() => setParentCcFile(undefined)}
							/>
						)}
					</div>
				</FormSection>

				<FormSection title={t("components.coachChild.label")}>
					<CoachChildField coach={coachParent} onChange={setCoachParent} />
				</FormSection>

				<FormSection title={t("admin.athletes.form.siblingsTitle")}>
					<div className="space-y-3">
						{selectedSiblings.length > 0 && (
							<div className="flex flex-wrap gap-2">
								{selectedSiblings.map((sibling) => (
									<div
										key={sibling.id}
										className="flex items-center gap-2 rounded-lg border border-border bg-surface px-3 py-2"
									>
										<Avatar
											initial={initials(sibling.name)}
											photoUrl={sibling.photoUrl ?? null}
											alt=""
											size="sm"
										/>
										<div>
											<span className="text-sm font-medium">{sibling.name}</span>
											<span className="ml-2 text-xs text-text-light">
												{formatDate(sibling.birthDate)}
											</span>
										</div>
										<button
											type="button"
											onClick={() => removeSibling(sibling.id)}
											className="inline-flex h-8 w-8 shrink-0 cursor-pointer items-center justify-center rounded text-text-light hover:bg-surface-dim hover:text-status-danger-text pointer-coarse:h-11 pointer-coarse:w-11"
											aria-label={t("common.remove")}
										>
											<Icon name={ICONS.remove} size={18} />
										</button>
									</div>
								))}
							</div>
						)}

						<div>
							<p className="mb-2 text-xs text-text-light">
								{t("admin.athletes.form.siblingsHint")}
							</p>
							<AthleteTypeahead
								placeholder={t("admin.athletes.siblings.searchPlaceholder")}
								noResultsText={t("admin.athletes.siblings.noResults")}
								excludeIds={selectedSiblings.map((s) => s.id)}
								onSelect={handleSiblingSelect}
							/>
						</div>
					</div>
				</FormSection>
			</fieldset>
		</AdminEntityForm>
	);
}
