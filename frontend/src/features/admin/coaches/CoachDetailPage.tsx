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
import { GenderField } from "@/components/form/GenderField";
import { StaffFunctionPicker, staffFunctionsProblem } from "@/components/form/StaffFunctionPicker";
import { PhotoAvatar } from "@/components/PhotoAvatar";
import {
	Alert,
	BackLink,
	ConfirmDialog,
	EditDialog,
	EmptyState,
	ICONS,
	Icon,
	LoadingState,
	showSuccess,
} from "@/components/ui";
import { DetailSection } from "@/components/ui/DetailSection";
import { reportRequestFailure } from "@/components/ui/ErrorToast";
import { CoachPaymentsSection } from "@/features/admin/coaches/CoachPaymentsSection";
import { CoachAccountSection } from "@/features/admin/coaches/components/CoachAccountSection";
import { CoachFamilySection } from "@/features/admin/coaches/components/CoachFamilySection";
import { CoachTeamsSection } from "@/features/admin/coaches/components/CoachTeamsSection";
import { EquipmentOrdersSection } from "@/features/admin/equipment/EquipmentOrdersSection";
import { AdminDetailPage } from "@/features/admin/shared/AdminDetailPage";
import { staffFunctionLabel } from "@/features/coach/functions/staffFunctionLabel";
import { t } from "@/i18n/t";
import { initials } from "@/utils/initials";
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

type CoachSection = "personalData" | "license" | "monthlyPayment" | "sports";

function buildFormFromCoach(c: CoachDetail): UpdateCoachRequest {
	return {
		fullName: c.fullName,
		kind: c.kind,
		staffRoles: c.staffRoles ?? [],
		birthDate: c.birthDate,
		gender: c.gender ?? undefined,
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
	/** The section whose dialog is open; `form` is its draft. */
	const [section, setSection] = useState<CoachSection | null>(null);
	const [editError, setEditError] = useState<string | null>(null);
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
			.catch(reportRequestFailure);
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
		if (!section) setForm(buildFormFromCoach(updated));
	}

	/** Reloads the documents and photo. The form is left alone so edits in progress survive an upload. */
	function refreshCoach() {
		if (!id) return;
		fetchCoachById(id).then(setCoach).catch(reportRequestFailure);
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

	/** Checks the draft, asks about a coach/staff switch, then saves; true when it was saved. */
	async function requestSave(): Promise<boolean> {
		if (!form) return false;
		if (hasValidationErrors()) {
			setEditError(t("admin.coaches.validationErrors"));
			return false;
		}
		const rolesProblem =
			form.kind === "STAFF" ? staffFunctionsProblem(form.staffRoles ?? []) : null;
		if (rolesProblem) {
			setEditError(rolesProblem);
			return false;
		}
		// Moving between coach and staff changes who can sign in, so it is confirmed first.
		if (form.kind !== coach?.kind) {
			setConfirmingKindChange(true);
			return false;
		}
		return save();
	}

	async function save(): Promise<boolean> {
		if (!id || !form) return false;
		setConfirmingKindChange(false);
		setEditError(null);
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
			return true;
		} catch (err) {
			setEditError(
				err instanceof Error
					? err.message
					: t("common.errorGeneric", { action: t("common.errorActions.save") }),
			);
			return false;
		}
	}

	function openSection(next: CoachSection) {
		if (coach) setForm(buildFormFromCoach(coach));
		setEditError(null);
		setSection(next);
	}

	function closeSection() {
		if (coach) setForm(buildFormFromCoach(coach));
		setEditError(null);
		setSection(null);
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

	if (loading) return <LoadingState />;

	if (error && !coach) {
		return (
			<div>
				<BackLink onClick={() => navigate("/admin/equipa-tecnica")} className="mb-4">
					{t("admin.coaches.backToList")}
				</BackLink>
				<Alert>{error}</Alert>
			</div>
		);
	}

	if (!coach || !form) return null;

	function renderSportsReadOnly(f: UpdateCoachRequest) {
		if ((f.sports ?? []).length === 0) {
			return <EmptyState variant="section" message={t("admin.coaches.sports.noSports")} />;
		}
		return (
			<div className="flex flex-wrap gap-2">
				{(f.sports ?? []).map((s) => (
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

	const saved = buildFormFromCoach(coach);

	function renderPersonal(f: UpdateCoachRequest, editing: boolean) {
		return (
			<>
				<div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
					<Field
						label={t("admin.coaches.form.labelFullName")}
						value={f.fullName ?? ""}
						required
						editing={editing}
						onChange={(v) => setForm({ ...f, fullName: v })}
					/>
					<CoachKindField
						value={f.kind ?? "COACH"}
						editing={editing}
						onChange={(kind) => setForm({ ...f, kind })}
					/>
					<Field
						label={t("admin.coaches.form.labelBirthDate")}
						value={f.birthDate ?? ""}
						type="date"
						editing={editing}
						max={yesterdayIso()}
						onChange={(v) => setForm({ ...f, birthDate: v || null })}
					/>
					<GenderField
						value={f.gender ?? ""}
						editing={editing}
						onChange={(gender) => setForm({ ...f, gender })}
					/>
					<Field
						label={t("admin.coaches.form.labelPhone")}
						value={f.phone ?? ""}
						digitsOnly
						editing={editing}
						onChange={(v) => setForm({ ...f, phone: v || null })}
						maxLength={9}
						validate={(v) => /^9\d{8}$/.test(v)}
						errorMessage={t("admin.coaches.form.errorInvalidPhone")}
					/>
					<Field
						label={t("admin.coaches.form.labelEmail")}
						value={f.email ?? ""}
						type="email"
						editing={editing}
						onChange={(v) => setForm({ ...f, email: v || null })}
						validate={(v) => /^[a-zA-Z0-9._%+-]+@[a-zA-Z0-9.-]+\.[a-zA-Z]{2,}$/.test(v)}
						errorMessage={t("admin.coaches.form.errorInvalidEmail")}
					/>
					<Field
						label={t("admin.coaches.form.labelNif")}
						value={f.nif ?? ""}
						digitsOnly
						editing={editing}
						onChange={(v) => setForm({ ...f, nif: v || null })}
						maxLength={9}
						validate={validateNif}
						errorMessage={t("admin.coaches.form.errorInvalidNif")}
					/>
					<Field
						label={t("admin.coaches.form.labelCc")}
						value={f.cc ?? ""}
						editing={editing}
						onChange={(v) => setForm({ ...f, cc: v || null })}
						maxLength={14}
						validate={validateCc}
						errorMessage={t("enrollment.validation.invalidCc")}
					/>
					<Field
						label={t("admin.coaches.form.labelCcValidity")}
						value={f.ccValidity ?? ""}
						type="date"
						editing={editing}
						onChange={(v) => setForm({ ...f, ccValidity: v || null })}
					/>
					<Field
						label={t("admin.coaches.form.labelIban")}
						value={f.iban ?? ""}
						editing={editing}
						onChange={(v) => setForm({ ...f, iban: v || null })}
						maxLength={IBAN_MAX_LENGTH}
						validate={isValidPtIban}
						errorMessage={t("admin.coaches.form.errorInvalidIban")}
					/>
					<CoachDetailsFields
						editing={editing}
						value={{
							address: f.address ?? "",
							postalCode: f.postalCode ?? "",
							city: f.city ?? "",
							profession: f.profession ?? "",
						}}
						onChange={(details) => setForm({ ...f, ...details })}
					/>
					<CheckboxField
						label={t("admin.coaches.securityManager.label")}
						info={{
							title: t("admin.coaches.securityManager.label"),
							text: t("admin.coaches.securityManager.info"),
						}}
						checked={f.securityManager ?? false}
						editing={editing}
						onChange={changeSecurityManager}
					/>
				</div>
				{f.kind === "STAFF" && (
					<div className="mt-4">
						{editing ? (
							<StaffFunctionPicker
								value={f.staffRoles ?? []}
								onChange={(staffRoles) => setForm({ ...f, staffRoles })}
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
									{(f.staffRoles ?? []).map(staffFunctionLabel).join(", ") || "—"}
								</p>
							</div>
						)}
					</div>
				)}
			</>
		);
	}

	function renderLicense(f: UpdateCoachRequest, editing: boolean) {
		return (
			<CoachLicenseFields
				editing={editing}
				value={{
					tptdNumber: f.tptdNumber ?? "",
					tptdGrade: f.tptdGrade ?? "",
					tptdValidity: f.tptdValidity ?? "",
					uefaGrade: f.uefaGrade ?? "",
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
		);
	}

	function renderPayment(f: UpdateCoachRequest, editing: boolean) {
		return (
			<>
				{!editing ? (
					<div className="flex items-center gap-2">
						<span className="text-sm font-medium text-on-surface-variant">
							{getPaymentDisplayValue(showPayment, f.monthlyPayment)}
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
							{showPayment ? <Icon name={ICONS.hidden} /> : <Icon name={ICONS.visible} />}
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
								value={f.monthlyPayment ?? ""}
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
			</>
		);
	}

	function renderSports(f: UpdateCoachRequest, editing: boolean) {
		return (
			<>
				{!editing ? (
					renderSportsReadOnly(f)
				) : (
					<div className="space-y-3">
						<div className="flex flex-wrap gap-2">
							{(f.sports ?? []).map((s) => (
								<span
									key={s}
									className="flex items-center gap-1 rounded bg-primary/10 px-2 py-1 text-sm font-medium text-primary"
								>
									{s}
									<button
										type="button"
										onClick={() => removeSport(s)}
										aria-label={t("admin.coaches.sports.remove", { sport: s })}
										className="ml-1 inline-flex cursor-pointer text-primary/60 hover:text-status-danger-text"
									>
										<Icon name={ICONS.remove} size={16} />
									</button>
								</span>
							))}
						</div>
						<div className="flex gap-2">
							<select
								value=""
								onChange={(e) => addSport(e.target.value)}
								className="form-input"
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
			</>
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
					initial={initials(coach.name)}
					name={coach.name}
					entityType="COACH"
					entityId={id as string}
					onPhotoChange={() => refreshCoach()}
				/>
			}
			subtitle={(coach.sports ?? []).length > 0 ? (coach.sports ?? []).join(", ") : undefined}
			onDelete={() => setShowDeleteDialog(true)}
			error={error}
		>
			{/* Personal Info */}
			<DetailSection
				title={t("admin.coaches.sections.personalData")}
				onEdit={() => openSection("personalData")}
			>
				{renderPersonal(saved, false)}
			</DetailSection>

			{hasLicences(saved.kind ?? "COACH", saved.sports) && (
				<DetailSection
					title={t("admin.coaches.sections.license")}
					onEdit={() => openSection("license")}
				>
					{renderLicense(saved, false)}
				</DetailSection>
			)}

			{/* Pagamento */}
			<DetailSection
				title={t("admin.coaches.sections.monthlyPayment")}
				onEdit={() => openSection("monthlyPayment")}
			>
				{renderPayment(saved, false)}
			</DetailSection>

			{/* Sports */}
			<DetailSection
				title={t("admin.coaches.sections.sports")}
				onEdit={() => openSection("sports")}
			>
				{renderSports(saved, false)}
			</DetailSection>

			<EditDialog
				open={section !== null}
				title={
					section
						? t("common.editSection", {
								section: t(`admin.coaches.sections.${section}`).toLowerCase(),
							})
						: ""
				}
				dirty={section !== null && JSON.stringify(form) !== JSON.stringify(saved)}
				error={editError}
				maxWidth="max-w-2xl"
				onSave={requestSave}
				onClose={closeSection}
			>
				{section === "personalData" && renderPersonal(form, true)}
				{section === "license" && renderLicense(form, true)}
				{section === "monthlyPayment" && renderPayment(form, true)}
				{section === "sports" && renderSports(form, true)}
			</EditDialog>

			<DetailSection title={t("admin.coaches.sections.documents")}>
				<ul className="divide-y divide-border">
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
					{hasLicences(saved.kind ?? "COACH", saved.sports) && (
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
					{hasLicences(saved.kind ?? "COACH", saved.sports) && (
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
					{hasLicences(saved.kind ?? "COACH", saved.sports) && (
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
				</ul>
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
				onConfirm={async () => {
					if (await save()) {
						setSection(null);
						showSuccess();
					}
				}}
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
