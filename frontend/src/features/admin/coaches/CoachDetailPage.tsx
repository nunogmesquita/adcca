import { useEffect, useMemo, useState } from "react";
import { useNavigate, useParams } from "react-router";
import {
	type CoachDetail,
	deleteCoach,
	fetchCoachById,
	fetchSports,
	type UpdateCoachRequest,
	updateCoach,
} from "@/api/admin.ts";
import { STAFF_ROLES } from "@/api/coachTeams";
import type { DocumentInfo, DocumentType } from "@/api/documents";
import { DocumentUpload } from "@/components/DocumentUpload";
import {
	CheckboxField,
	CoachDetailsFields,
	CoachKindField,
	CoachLicenseFields,
	DropLicencesDialog,
	Field,
} from "@/components/form";
import { StaffFunctionPicker, staffFunctionsProblem } from "@/components/form/StaffFunctionPicker";
import { ConfirmDialog, PhotoAvatar } from "@/components/ui";
import { CoachPaymentsSection } from "@/features/admin/coaches/CoachPaymentsSection";
import { CoachAccountSection } from "@/features/admin/coaches/components/CoachAccountSection";
import { CoachFamilySection } from "@/features/admin/coaches/components/CoachFamilySection";
import { CoachTeamsSection } from "@/features/admin/coaches/components/CoachTeamsSection";
import { EquipmentOrdersSection } from "@/features/admin/equipment/EquipmentOrdersSection";
import { AdminDetailPage } from "@/features/admin/shared/AdminDetailPage";
import { DetailSection } from "@/features/admin/shared/DetailSection";
import { staffFunctionLabel } from "@/features/coach/functions/staffFunctionLabel";
import { t } from "@/i18n/t";
import { money } from "@/utils/money";
import {
	FUTSAL,
	hasLicences,
	isPhysio,
	LICENCE_DOCUMENTS,
	needsCriminalRecord,
	SECURITY_DOCUMENTS,
} from "@/utils/sportRules";
import {
	IBAN_MAX_LENGTH,
	isValidPtIban,
	normalizeIban,
	validateCc,
	validateNif,
	validateZipCode,
	yesterdayIso,
} from "@/utils/validation.ts";

function buildFormFromCoach(c: CoachDetail): UpdateCoachRequest {
	return {
		fullName: c.fullName,
		kind: c.kind,
		staffRoles: c.staffRoles ?? [],
		birthDate: c.birthDate,
		sports: c.sports,
		phone: c.phone,
		email: c.email,
		nif: c.nif,
		cc: c.cc,
		ccValidity: c.ccValidity,
		iban: c.iban,
		address: c.address,
		postalCode: c.postalCode,
		city: c.city,
		profession: c.profession,
		securityManager: c.securityManager,
		tptdNumber: c.tptdNumber,
		tptdGrade: c.tptdGrade,
		tptdValidity: c.tptdValidity,
		uefaGrade: c.uefaGrade,
		monthlyPayment: c.monthlyPayment,
	};
}

export function CoachDetailPage() {
	const { id } = useParams<{ id: string }>();
	const navigate = useNavigate();
	const [coach, setCoach] = useState<CoachDetail | null>(null);
	const [loading, setLoading] = useState(true);
	const [editing, setEditing] = useState(false);
	const [saving, setSaving] = useState(false);
	const [deleting, setDeleting] = useState(false);
	const [showDeleteDialog, setShowDeleteDialog] = useState(false);
	const [confirmingDropFutsal, setConfirmingDropFutsal] = useState(false);
	const [confirmingKindChange, setConfirmingKindChange] = useState(false);
	const [confirmingDropSecurity, setConfirmingDropSecurity] = useState(false);
	const [error, setError] = useState<string | null>(null);
	const [form, setForm] = useState<UpdateCoachRequest | null>(null);
	const [allSports, setAllSports] = useState<string[]>([]);
	const [showPayment, setShowPayment] = useState(false);

	useEffect(() => {
		fetchSports()
			.then((sports) => setAllSports(sports.toSorted((a, b) => a.localeCompare(b, "pt"))))
			.catch(() => {});
	}, []);

	const availableToAdd = useMemo(
		() => allSports.filter((s) => !(form?.sports ?? []).includes(s)),
		[allSports, form?.sports],
	);

	useEffect(() => {
		if (!id) return;
		setLoading(true);
		fetchCoachById(id)
			.then((data) => {
				setCoach(data);
				setForm(buildFormFromCoach(data));
			})
			.catch(() => setError(t("admin.coaches.notFound")))
			.finally(() => setLoading(false));
	}, [id]);

	/** The server's coach after an account action: the form follows it unless it is being edited. */
	function applyServerCoach(updated: CoachDetail) {
		setCoach(updated);
		if (!editing) setForm(buildFormFromCoach(updated));
	}

	/** Reloads the documents and photo. The form is left alone so edits in progress survive an upload. */
	function refreshCoach() {
		if (!id) return;
		fetchCoachById(id)
			.then(setCoach)
			.catch(() => {});
	}

	function hasValidationErrors(): boolean {
		if (!form) return true;
		if (form.phone && !/^9\d{8}$/.test(form.phone)) return true;
		if (form.nif && !validateNif(form.nif)) return true;
		if (form.cc && !validateCc(form.cc)) return true;
		if (form.iban && !isValidPtIban(form.iban)) return true;
		if (form.postalCode && !validateZipCode(form.postalCode)) return true;
		if (form.email && !/^[a-zA-Z0-9._%+-]+@[a-zA-Z0-9.-]+\.[a-zA-Z]{2,}$/.test(form.email))
			return true;
		return false;
	}

	function handleSave() {
		if (!form) return;
		if (hasValidationErrors()) {
			setError(t("admin.coaches.validationErrors"));
			return;
		}
		const rolesProblem =
			form.kind === "STAFF" ? staffFunctionsProblem(form.staffRoles ?? []) : null;
		if (rolesProblem) {
			setError(rolesProblem);
			return;
		}
		// Moving between coach and staff changes who can sign in, so it is confirmed first.
		if (form.kind !== coach?.kind) setConfirmingKindChange(true);
		else save();
	}

	async function save() {
		if (!id || !form) return;
		setConfirmingKindChange(false);
		setSaving(true);
		setError(null);
		try {
			const cleaned: UpdateCoachRequest = {
				...form,
				birthDate: form.birthDate || null,
				phone: form.phone || null,
				email: form.email || null,
				nif: form.nif || null,
				cc: form.cc || null,
				ccValidity: form.ccValidity || null,
				iban: form.iban ? normalizeIban(form.iban) : null,
				address: form.address || null,
				postalCode: form.postalCode || null,
				city: form.city || null,
				profession: form.profession || null,
				tptdNumber: form.tptdNumber || null,
				tptdGrade: form.tptdGrade || null,
				tptdValidity: form.tptdValidity || null,
				uefaGrade: form.uefaGrade || null,
				monthlyPayment: form.monthlyPayment ?? null,
				staffRoles: form.kind === "STAFF" ? form.staffRoles : undefined,
			};
			const updated = await updateCoach(id, cleaned);
			setCoach(updated);
			setForm(buildFormFromCoach(updated));
			setEditing(false);
		} catch (err) {
			setError(
				err instanceof Error
					? err.message
					: t("common.errorGeneric", { action: t("common.errorActions.save") }),
			);
		} finally {
			setSaving(false);
		}
	}

	function handleCancel() {
		if (coach) setForm(buildFormFromCoach(coach));
		setEditing(false);
		setError(null);
	}

	async function handleDelete() {
		if (!id) return;
		setDeleting(true);
		try {
			await deleteCoach(id);
			navigate("/admin/equipa-tecnica");
		} catch (err) {
			setError(
				err instanceof Error
					? err.message
					: t("common.errorGeneric", { action: t("common.errorActions.delete") }),
			);
			setDeleting(false);
			setShowDeleteDialog(false);
		}
	}

	function addSport(s: string) {
		if (!s || !form) return;
		if (!(form.sports ?? []).includes(s)) {
			setForm({ ...form, sports: [...(form.sports ?? []), s] });
		}
	}

	function removeSport(s: string) {
		if (!form) return;
		if (s === FUTSAL && hasLicenceData()) {
			setConfirmingDropFutsal(true);
			return;
		}
		setForm({ ...form, sports: (form.sports ?? []).filter((x) => x !== s) });
	}

	/** Whether taking Futsal off would delete something: licence fields or licence documents. */
	function hasLicenceData(): boolean {
		const documents = coach?.documents ?? [];
		return (
			Boolean(form?.tptdNumber || form?.tptdGrade || form?.tptdValidity || form?.uefaGrade) ||
			documents.some((d) => LICENCE_DOCUMENTS.has(d.docType as DocumentType))
		);
	}

	function changeSecurityManager(securityManager: boolean) {
		if (!form) return;
		const documents = coach?.documents ?? [];
		if (
			!securityManager &&
			documents.some((d) => SECURITY_DOCUMENTS.has(d.docType as DocumentType))
		) {
			setConfirmingDropSecurity(true);
			return;
		}
		setForm({ ...form, securityManager });
	}

	function dropFutsal() {
		if (!form) return;
		setConfirmingDropFutsal(false);
		setForm({
			...form,
			sports: (form.sports ?? []).filter((x) => x !== FUTSAL),
			tptdNumber: null,
			tptdGrade: null,
			tptdValidity: null,
			uefaGrade: null,
		});
	}

	if (loading) return <p className="text-sm text-text-light">{t("common.loading")}</p>;

	if (error && !coach) {
		return (
			<div>
				<button
					type="button"
					onClick={() => navigate("/admin/equipa-tecnica")}
					className="mb-4 text-sm text-primary hover:underline cursor-pointer"
				>
					← {t("admin.coaches.backToList")}
				</button>
				<p className="text-sm text-primary">{error}</p>
			</div>
		);
	}

	if (!coach || !form) return null;

	function renderSportsReadOnly() {
		if ((form?.sports ?? []).length === 0) {
			return <p className="text-sm text-text-light">{t("admin.coaches.sports.noSports")}</p>;
		}
		return (
			<div className="flex flex-wrap gap-2">
				{(form?.sports ?? []).map((s) => (
					<span
						key={s}
						className="rounded bg-primary/10 px-2 py-1 text-sm font-medium text-primary"
					>
						{s}
					</span>
				))}
			</div>
		);
	}

	return (
		<AdminDetailPage
			backLabel={t("admin.coaches.backToList")}
			onBack={() => navigate("/admin/equipa-tecnica")}
			title={coach.name}
			avatarContent={
				<PhotoAvatar
					photoUrl={coach.photoUrl}
					photoDocumentId={coach.documents?.find((d) => d.docType === "PHOTO")?.id}
					initial={coach.name.charAt(0)}
					name={coach.name}
					entityType="COACH"
					entityId={id as string}
					onPhotoChange={() => refreshCoach()}
				/>
			}
			subtitle={(coach.sports ?? []).length > 0 ? (coach.sports ?? []).join(", ") : undefined}
			editing={editing}
			onEdit={() => setEditing(true)}
			onCancelEdit={handleCancel}
			onSave={handleSave}
			onDelete={() => setShowDeleteDialog(true)}
			saving={saving}
			error={error}
		>
			{/* Personal Info */}
			<DetailSection title={t("admin.coaches.sections.personalData")}>
				<div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
					<Field
						label={t("admin.coaches.form.labelFullName")}
						value={form.fullName ?? ""}
						required
						editing={editing}
						onChange={(v) => setForm({ ...form, fullName: v })}
					/>
					<CoachKindField
						value={form.kind ?? "COACH"}
						editing={editing}
						onChange={(kind) => setForm({ ...form, kind })}
					/>
					<Field
						label={t("admin.coaches.form.labelBirthDate")}
						value={form.birthDate ?? ""}
						type="date"
						editing={editing}
						max={yesterdayIso()}
						onChange={(v) => setForm({ ...form, birthDate: v || null })}
					/>
					<Field
						label={t("admin.coaches.form.labelPhone")}
						value={form.phone ?? ""}
						digitsOnly
						editing={editing}
						onChange={(v) => setForm({ ...form, phone: v || null })}
						maxLength={9}
						validate={(v) => /^9\d{8}$/.test(v)}
						errorMessage={t("admin.coaches.form.errorInvalidPhone")}
					/>
					<Field
						label={t("admin.coaches.form.labelEmail")}
						value={form.email ?? ""}
						type="email"
						editing={editing}
						onChange={(v) => setForm({ ...form, email: v || null })}
						validate={(v) => /^[a-zA-Z0-9._%+-]+@[a-zA-Z0-9.-]+\.[a-zA-Z]{2,}$/.test(v)}
						errorMessage={t("admin.coaches.form.errorInvalidEmail")}
					/>
					<Field
						label={t("admin.coaches.form.labelNif")}
						value={form.nif ?? ""}
						digitsOnly
						editing={editing}
						onChange={(v) => setForm({ ...form, nif: v || null })}
						maxLength={9}
						validate={validateNif}
						errorMessage={t("admin.coaches.form.errorInvalidNif")}
					/>
					<Field
						label={t("admin.coaches.form.labelCc")}
						value={form.cc ?? ""}
						editing={editing}
						onChange={(v) => setForm({ ...form, cc: v || null })}
						maxLength={14}
						validate={validateCc}
						errorMessage={t("enrollment.validation.invalidCc")}
					/>
					<Field
						label={t("admin.coaches.form.labelCcValidity")}
						value={form.ccValidity ?? ""}
						type="date"
						editing={editing}
						onChange={(v) => setForm({ ...form, ccValidity: v || null })}
					/>
					<Field
						label={t("admin.coaches.form.labelIban")}
						value={form.iban ?? ""}
						editing={editing}
						onChange={(v) => setForm({ ...form, iban: v || null })}
						maxLength={IBAN_MAX_LENGTH}
						validate={isValidPtIban}
						errorMessage={t("admin.coaches.form.errorInvalidIban")}
					/>
					<CoachDetailsFields
						editing={editing}
						value={{
							address: form.address ?? "",
							postalCode: form.postalCode ?? "",
							city: form.city ?? "",
							profession: form.profession ?? "",
						}}
						onChange={(details) => setForm({ ...form, ...details })}
					/>
					<CheckboxField
						label={t("admin.coaches.securityManager.label")}
						info={{
							title: t("admin.coaches.securityManager.label"),
							text: t("admin.coaches.securityManager.info"),
						}}
						checked={form.securityManager ?? false}
						editing={editing}
						onChange={changeSecurityManager}
					/>
				</div>
				{form.kind === "STAFF" && (
					<div className="mt-4">
						{editing ? (
							<StaffFunctionPicker
								value={form.staffRoles ?? []}
								onChange={(staffRoles) => setForm({ ...form, staffRoles })}
								options={STAFF_ROLES}
								legend={t("admin.coaches.staffRoles.title")}
								hint={t("admin.coaches.staffRoles.hint")}
							/>
						) : (
							<div>
								<p className="text-label mb-1 text-on-surface-variant">
									{t("admin.coaches.staffRoles.title")}
								</p>
								<p className="text-body-md text-on-surface">
									{(form.staffRoles ?? []).map(staffFunctionLabel).join(", ") || "—"}
								</p>
							</div>
						)}
					</div>
				)}
			</DetailSection>

			{hasLicences(form.kind ?? "COACH", form.sports) && (
				<DetailSection title={t("admin.coaches.sections.license")}>
					<CoachLicenseFields
						editing={editing}
						value={{
							tptdNumber: form.tptdNumber ?? "",
							tptdGrade: form.tptdGrade ?? "",
							tptdValidity: form.tptdValidity ?? "",
							uefaGrade: form.uefaGrade ?? "",
						}}
						onChange={(license) =>
							setForm({
								...form,
								tptdNumber: license.tptdNumber,
								tptdGrade: license.tptdGrade || null,
								tptdValidity: license.tptdValidity,
								uefaGrade: license.uefaGrade || null,
							})
						}
					/>
				</DetailSection>
			)}

			{/* Pagamento */}
			<DetailSection title={t("admin.coaches.sections.monthlyPayment")}>
				{!editing ? (
					<div className="flex items-center gap-2">
						<span className="text-sm font-medium text-on-surface-variant">
							{getPaymentDisplayValue(showPayment, form.monthlyPayment)}
						</span>
						<button
							type="button"
							onClick={() => setShowPayment(!showPayment)}
							className="text-text-muted cursor-pointer hover:text-text-muted"
							aria-label={
								showPayment
									? t("admin.coaches.monthlyPayment.hideValue")
									: t("admin.coaches.monthlyPayment.showValue")
							}
						>
							{showPayment ? (
								<svg
									xmlns="http://www.w3.org/2000/svg"
									viewBox="0 0 24 24"
									fill="none"
									stroke="currentColor"
									strokeWidth="2"
									strokeLinecap="round"
									strokeLinejoin="round"
									className="w-5 h-5"
									aria-hidden="true"
								>
									<path d="M9.88 9.88a3 3 0 1 0 4.24 4.24" />
									<path d="M10.73 5.08A10.43 10.43 0 0 1 12 5c7 0 10 7 10 7a13.16 13.16 0 0 1-1.67 2.68" />
									<path d="M6.61 6.61A13.526 13.526 0 0 0 2 12s3 7 10 7a9.74 9.74 0 0 0 5.39-1.61" />
									<line x1="2" x2="22" y1="2" y2="22" />
								</svg>
							) : (
								<svg
									xmlns="http://www.w3.org/2000/svg"
									viewBox="0 0 24 24"
									fill="none"
									stroke="currentColor"
									strokeWidth="2"
									strokeLinecap="round"
									strokeLinejoin="round"
									className="w-5 h-5"
									aria-hidden="true"
								>
									<path d="M2 12s3-7 10-7 10 7 10 7-3 7-10 7-10-7-10-7Z" />
									<circle cx="12" cy="12" r="3" />
								</svg>
							)}
						</button>
					</div>
				) : (
					<div className="max-w-xs">
						<label className="block text-xs font-medium text-text-muted mb-1">
							<span>{t("admin.coaches.monthlyPayment.monthlyValue")}</span>
							<input
								type="number"
								step="0.01"
								min="0"
								className="mt-1 block w-full rounded border border-border bg-surface px-3 py-1.5 text-sm font-normal text-on-surface focus:border-on-surface focus:outline-none"
								value={form.monthlyPayment ?? ""}
								onChange={(e) =>
									setForm({
										...form,
										monthlyPayment: e.target.value ? Number(e.target.value) : null,
									})
								}
								placeholder={t("admin.coaches.monthlyPayment.placeholder")}
							/>
						</label>
					</div>
				)}
			</DetailSection>

			{/* Sports */}
			<DetailSection title={t("admin.coaches.sections.sports")}>
				{!editing ? (
					renderSportsReadOnly()
				) : (
					<div className="space-y-3">
						<div className="flex flex-wrap gap-2">
							{(form.sports ?? []).map((s) => (
								<span
									key={s}
									className="flex items-center gap-1 rounded bg-primary/10 px-2 py-1 text-sm font-medium text-primary"
								>
									{s}
									<button
										type="button"
										onClick={() => removeSport(s)}
										className="ml-1 text-primary/60 hover:text-red-500 cursor-pointer"
									>
										×
									</button>
								</span>
							))}
						</div>
						<div className="flex gap-2">
							<select
								value=""
								onChange={(e) => addSport(e.target.value)}
								className="rounded border border-border bg-surface px-3 py-1.5 text-sm focus:border-on-surface focus:outline-none"
								disabled={availableToAdd.length === 0}
							>
								<option value="">
									{availableToAdd.length === 0
										? t("admin.coaches.sports.noMoreSports")
										: t("admin.coaches.sports.addSports")}
								</option>
								{availableToAdd.map((s) => (
									<option key={s} value={s}>
										{s}
									</option>
								))}
							</select>
						</div>
					</div>
				)}
			</DetailSection>

			<DetailSection title={t("admin.coaches.sections.documents")}>
				<div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
					<DocumentUpload
						entityType="COACH"
						entityId={id as string}
						docType="CITIZEN_CARD"
						label={t("admin.coaches.sections.citizenCard")}
						currentDocument={
							coach.documents?.find((d) => d.docType === "CITIZEN_CARD") as DocumentInfo | undefined
						}
						onUploadComplete={() => refreshCoach()}
						onDelete={() => refreshCoach()}
					/>
					{hasLicences(form.kind ?? "COACH", form.sports) && (
						<DocumentUpload
							entityType="COACH"
							entityId={id as string}
							docType="TPTD_CERTIFICATE"
							label={t("admin.coaches.sections.tptdCertificate")}
							currentDocument={
								coach.documents?.find((d) => d.docType === "TPTD_CERTIFICATE") as
									| DocumentInfo
									| undefined
							}
							onUploadComplete={() => refreshCoach()}
							onDelete={() => refreshCoach()}
						/>
					)}
					{hasLicences(form.kind ?? "COACH", form.sports) && (
						<DocumentUpload
							entityType="COACH"
							entityId={id as string}
							docType="UEFA_LICENSE"
							label={t("admin.coaches.sections.uefaLicense")}
							currentDocument={
								coach.documents?.find((d) => d.docType === "UEFA_LICENSE") as
									| DocumentInfo
									| undefined
							}
							onUploadComplete={() => refreshCoach()}
							onDelete={() => refreshCoach()}
						/>
					)}
					{hasLicences(form.kind ?? "COACH", form.sports) && (
						<DocumentUpload
							entityType="COACH"
							entityId={id as string}
							docType="LINK_DECLARATION"
							label={t("admin.coaches.sections.linkDeclaration")}
							currentDocument={
								coach.documents?.find((d) => d.docType === "LINK_DECLARATION") as
									| DocumentInfo
									| undefined
							}
							onUploadComplete={() => refreshCoach()}
							onDelete={() => refreshCoach()}
						/>
					)}
					<DocumentUpload
						entityType="COACH"
						entityId={id as string}
						docType="PHOTO"
						label={t("admin.coaches.sections.photo")}
						currentDocument={
							coach.documents?.find((d) => d.docType === "PHOTO") as DocumentInfo | undefined
						}
						onUploadComplete={() => refreshCoach()}
						onDelete={() => refreshCoach()}
					/>
					{needsCriminalRecord(coach.kind, coach.sports, coach.securityManager) && (
						<DocumentUpload
							entityType="COACH"
							entityId={id as string}
							docType="CRIMINAL_RECORD"
							label={t("admin.coaches.sections.criminalRecord")}
							currentDocument={
								coach.documents?.find((d) => d.docType === "CRIMINAL_RECORD") as
									| DocumentInfo
									| undefined
							}
							onUploadComplete={() => refreshCoach()}
							onDelete={() => refreshCoach()}
						/>
					)}
					{coach.kind === "STAFF" && isPhysio(coach.staffRoles) && (
						<DocumentUpload
							entityType="COACH"
							entityId={id as string}
							docType="PHYSIO_LICENCE"
							label={t("admin.coaches.sections.physioLicence")}
							currentDocument={
								coach.documents?.find((d) => d.docType === "PHYSIO_LICENCE") as
									| DocumentInfo
									| undefined
							}
							onUploadComplete={() => refreshCoach()}
							onDelete={() => refreshCoach()}
						/>
					)}
					{/* Follows the saved flag, so ticking, uploading and cancelling leaves no stray files. */}
					{coach.securityManager && (
						<>
							<DocumentUpload
								entityType="COACH"
								entityId={id as string}
								docType="SBV_DIPLOMA"
								label={t("admin.coaches.sections.sbvDiploma")}
								currentDocument={
									coach.documents?.find((d) => d.docType === "SBV_DIPLOMA") as
										| DocumentInfo
										| undefined
								}
								onUploadComplete={() => refreshCoach()}
								onDelete={() => refreshCoach()}
							/>
							<DocumentUpload
								entityType="COACH"
								entityId={id as string}
								docType="SECURITY_COURSE"
								label={t("admin.coaches.sections.securityCourse")}
								currentDocument={
									coach.documents?.find((d) => d.docType === "SECURITY_COURSE") as
										| DocumentInfo
										| undefined
								}
								onUploadComplete={() => refreshCoach()}
								onDelete={() => refreshCoach()}
							/>
						</>
					)}
				</div>
			</DetailSection>

			{/* Conta de acesso */}
			<DetailSection title={t("admin.coaches.sections.account")}>
				<CoachAccountSection coach={coach} onChange={applyServerCoach} />
			</DetailSection>

			<DetailSection title={t("admin.coaches.sections.teams")}>
				<CoachTeamsSection coachId={id as string} />
			</DetailSection>

			<DetailSection title={t("admin.coachFamily.childrenTitle")}>
				<CoachFamilySection coach={coach} />
			</DetailSection>

			{/* Payment history */}
			<CoachPaymentsSection coachId={id as string} />

			{/* Equipment orders */}
			<DetailSection title={t("admin.coaches.sections.equipment")}>
				<EquipmentOrdersSection coachId={id as string} />
			</DetailSection>

			<ConfirmDialog
				open={confirmingKindChange}
				variant="primary"
				title={t(
					form.kind === "STAFF"
						? "admin.coaches.kindChange.toStaffTitle"
						: "admin.coaches.kindChange.toCoachTitle",
				)}
				message={t(
					form.kind === "STAFF"
						? "admin.coaches.kindChange.toStaffMessage"
						: "admin.coaches.kindChange.toCoachMessage",
				)}
				confirmLabel={t("admin.coaches.kindChange.confirm")}
				onConfirm={save}
				onCancel={() => setConfirmingKindChange(false)}
			/>
			<ConfirmDialog
				open={confirmingDropSecurity}
				title={t("admin.coaches.securityManager.dropTitle")}
				message={t("admin.coaches.securityManager.dropMessage")}
				confirmLabel={t("admin.coaches.securityManager.dropConfirm")}
				onConfirm={() => {
					setConfirmingDropSecurity(false);
					setForm({ ...form, securityManager: false });
				}}
				onCancel={() => setConfirmingDropSecurity(false)}
			/>
			<DropLicencesDialog
				open={confirmingDropFutsal}
				onConfirm={dropFutsal}
				onCancel={() => setConfirmingDropFutsal(false)}
			/>
			<ConfirmDialog
				open={showDeleteDialog}
				title={t("admin.coaches.deleteTitle")}
				message={t("admin.coaches.deleteMessage", { name: coach.name })}
				loading={deleting}
				loadingText={t("common.deleting")}
				onConfirm={handleDelete}
				onCancel={() => setShowDeleteDialog(false)}
			/>
		</AdminDetailPage>
	);
}

function getPaymentDisplayValue(
	showPayment: boolean,
	monthlyPayment: number | null | undefined,
): string {
	if (!showPayment) return t("common.currency.eurHidden");
	if (monthlyPayment != null) return money(monthlyPayment);
	return t("admin.coaches.monthlyPayment.notDefined");
}
