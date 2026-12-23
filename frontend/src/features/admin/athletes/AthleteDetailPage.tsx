import { useCallback, useEffect, useState } from "react";
import { useLocation, useNavigate, useParams, useSearchParams } from "react-router";
import { deleteAthletePermanently, restoreAthlete } from "@/api/athleteLifecycle";
import {
	type AthleteDetail,
	type AthleteTeamMembership,
	fetchAthleteById,
	fetchAthleteTeams,
	type UpdateAthleteRequest,
	updateAthlete,
} from "@/api/athletes";
import type { DocumentInfo } from "@/api/documents";
import { fetchTeams, type Team } from "@/api/teams";
import { DocumentUpload } from "@/components/DocumentUpload";
import { PhotoAvatar } from "@/components/PhotoAvatar";
import {
	Alert,
	Avatar,
	BackLink,
	Button,
	EditDialog,
	EntityLink,
	LoadingState,
	type MenuAction,
	showSuccess,
	TypedConfirmDialog,
	useSectionEdit,
} from "@/components/ui";
import { DetailSection } from "@/components/ui/DetailSection";
import { reportRequestFailure } from "@/components/ui/ErrorToast";
import { useActiveSeasonStatus } from "@/contexts/ActiveSeasonContext";
import { usePanelBase, useReadOnly } from "@/contexts/ReadOnlyContext";
import { EquipmentOrdersSection } from "@/features/admin/equipment/EquipmentOrdersSection";
import { AdminDetailPage } from "@/features/admin/shared/AdminDetailPage";
import { SuspensionSection } from "@/features/admin/shared/SuspensionSection";
import { SeasonPaperwork } from "@/features/coach/components/SeasonPaperwork";
import { useCcRenewalRequest } from "@/hooks/useCcRenewalRequest";
import { t } from "@/i18n";
import { formatDate } from "@/utils/dateUtils";
import { type ExameMedicoData, isEligibleForExameMedico } from "@/utils/fillExameMedico";
import type { Modelo2Data } from "@/utils/fillModelo2";
import { genderKey } from "@/utils/genderKey";
import { validateIdDocument } from "@/utils/idDocuments";
import { initials } from "@/utils/initials";
import { formatSchoolYear } from "@/utils/schoolYear";
import { shortName } from "@/utils/shortName";
import {
	validationMessages as msg,
	validateEmail,
	validateNif,
	validatePhone,
	validateZipCode,
} from "@/utils/validation";
import { ArchiveAthleteDialog } from "./components/ArchiveAthleteDialog";
import { AthleteCoachSection } from "./components/AthleteCoachSection";
import { AthleteDocumentsDialog } from "./components/AthleteDocumentsDialog";
import { AthleteGuardianFields, AthletePersonalFields } from "./components/AthleteForm";
import { AthleteHistorySection } from "./components/AthleteHistorySection";
import { AthletePaymentsSection } from "./components/AthletePaymentsSection";
import { AttendanceSection } from "./components/AttendanceSection";
import { ChangeGuardianDialog } from "./components/ChangeGuardianDialog";
import { CoGuardianSection } from "./components/CoGuardianSection";
import { EnrollmentHistorySection } from "./components/EnrollmentHistorySection";
import { SiblingsSection } from "./components/SiblingsSection";
import { TeamsSection } from "./components/TeamsSection";

// --- Form helpers ---

const ARCHIVED_BANNER = {
	ADMIN_ARCHIVED: "archivedByAdmin",
	PARENT_REMOVED_ACTIVITIES: "archivedByParent",
	NO_LIVE_ENROLLMENTS: "archivedNoEnrollments",
	unknown: "archivedUnknown",
} as const;

function buildFormFromAthlete(a: AthleteDetail): UpdateAthleteRequest {
	return {
		name: a.name,
		birthDate: a.birthDate,
		gender: a.gender,
		schoolYear: a.schoolYear,
		nif: a.nif,
		cc: a.cc,
		idDocumentType: a.idDocumentType ?? "CITIZEN_CARD",
		ccValidity: a.ccValidity,
		address: a.address,
		zipCode: a.zipCode,
		city: a.city,
		phone: a.phone,
		height: a.height,
		weight: a.weight,
		isCaldinhasStudent: a.isCaldinhasStudent,
		isEducatorChild: a.isEducatorChild ?? false,
		imageConsent: a.imageConsent ?? null,
		parent: {
			name: a.parent.name,
			email: a.parent.email,
			phone: a.parent.phone ?? "",
			nif: a.parent.nif,
			cc: a.parent.cc,
			idDocumentType: a.parent.idDocumentType ?? "CITIZEN_CARD",
			ccValidity: a.parent.ccValidity,
			relation: a.parent.relation,
			whatsAppConsent: a.parent.whatsAppConsent,
		},
	};
}

function cleanFormForSubmission(form: UpdateAthleteRequest): UpdateAthleteRequest {
	return {
		...form,
		schoolYear: form.schoolYear || null,
		nif: form.nif || null,
		cc: form.cc || null,
		ccValidity: form.ccValidity || null,
		address: form.address || null,
		zipCode: form.zipCode || null,
		city: form.city || null,
		phone: form.phone || null,
		height: form.height && form.height > 0 ? form.height : null,
		weight: form.weight && form.weight > 0 ? form.weight : null,
		// Unanswered stays unanswered until the admin ticks or unticks it.
		imageConsent: form.imageConsent ?? undefined,
		parent: form.parent
			? {
					...form.parent,
					phone: form.parent.phone || null,
					nif: form.parent.nif || null,
					cc: form.parent.cc || null,
					ccValidity: form.parent.ccValidity || null,
				}
			: undefined,
	};
}

// --- Component ---

export function AthleteDetailPage() {
	const { id } = useParams<{ id: string }>();
	const navigate = useNavigate();
	const location = useLocation();
	const panelBase = usePanelBase();
	// Back to wherever the athlete was opened from (Plantel, a list, a search); the list when opened cold.
	const goBack = () =>
		location.key === "default" ? navigate(`${panelBase}/atletas`) : navigate(-1);
	const readOnly = useReadOnly();
	const { status: seasonStatus, activeSeason } = useActiveSeasonStatus();
	// Opened from Atletas on a season other than the active one (?epoca=): "Arquivar" leaves only
	// that season, cancelling its enrollments and keeping the athlete.
	const [searchParams] = useSearchParams();
	const viewedSeason = searchParams.get("epoca");
	const leaveSeason =
		viewedSeason && activeSeason && viewedSeason !== activeSeason ? viewedSeason : undefined;
	const [athlete, setAthlete] = useState<AthleteDetail | null>(null);
	const [loading, setLoading] = useState(true);
	const [editError, setEditError] = useState<string | null>(null);
	const [restoring, setRestoring] = useState(false);
	const [showArchiveDialog, setShowArchiveDialog] = useState(false);
	const [showGuardianDialog, setShowGuardianDialog] = useState(false);
	const [showEraseDialog, setShowEraseDialog] = useState(false);
	const [erasing, setErasing] = useState(false);
	const [eraseError, setEraseError] = useState<string | null>(null);
	const [error, setError] = useState<string | null>(null);
	const [form, setForm] = useState<UpdateAthleteRequest | null>(null);
	const personal = useSectionEdit(form);
	const guardian = useSectionEdit(form);

	// Teams state
	const [athleteTeams, setAthleteTeams] = useState<AthleteTeamMembership[]>([]);
	const [availableTeamsByActivity, setAvailableTeamsByActivity] = useState<Record<string, Team[]>>(
		{},
	);
	const [assigningTeam, setAssigningTeam] = useState<string | null>(null);

	// PDF state
	const [showDocumentsDialog, setShowDocumentsDialog] = useState(false);
	const ccRequest = useCcRenewalRequest((emailSent) => {
		if (emailSent) showSuccess(t("admin.athletes.ccRequest.sent"));
		refreshAthlete();
	});

	// --- Fetch ---
	useEffect(() => {
		if (!id) return;
		setLoading(true);
		fetchAthleteById(id)
			.then((data) => {
				setAthlete(data);
				setForm(buildFormFromAthlete(data));
			})
			.catch(() => setError(t("admin.athletes.notFound")))
			.finally(() => setLoading(false));
	}, [id]);

	function refreshAthlete() {
		if (!id) return;
		fetchAthleteById(id)
			.then((data) => {
				setAthlete(data);
				setForm(buildFormFromAthlete(data));
			})
			.catch(reportRequestFailure);
	}

	// --- Fetch teams ---
	// The athlete's own teams come from the server; the teams to pick from are those of the sports
	// they are enrolled in.
	const refreshAthleteTeams = useCallback(() => {
		if (!id || seasonStatus === "loading" || seasonStatus === "none") return;
		fetchAthleteTeams(id).then(setAthleteTeams).catch(reportRequestFailure);
	}, [id, seasonStatus]);

	useEffect(() => {
		refreshAthleteTeams();
	}, [refreshAthleteTeams]);

	useEffect(() => {
		// Teams are looked up in the active season; without one the endpoint 404s.
		if (!athlete || seasonStatus === "loading" || seasonStatus === "none") return;
		const sportKeys = [
			...new Set(
				athlete.enrollmentHistory
					.flatMap((e) => e.selections)
					.filter((s) => s.status === "ACTIVE")
					.map((s) => s.sport),
			),
		];

		Promise.all(sportKeys.map((sport) => fetchTeams(sport).catch(() => [] as Team[])))
			.then((results) => {
				const bySport: Record<string, Team[]> = {};
				sportKeys.forEach((key, i) => {
					bySport[key] = results[i] ?? [];
				});
				setAvailableTeamsByActivity(bySport);
			})
			.catch(() => setAvailableTeamsByActivity({}));
	}, [athlete, seasonStatus]);

	// --- Actions ---
	const athleteDocument = athlete?.cc
		? { type: athlete.idDocumentType ?? "CITIZEN_CARD", number: athlete.cc }
		: null;
	const parentDocument = athlete?.parent.cc
		? { type: athlete.parent.idDocumentType ?? "CITIZEN_CARD", number: athlete.parent.cc }
		: null;

	function hasValidationErrors(draft: UpdateAthleteRequest): boolean {
		const checks: [string | null | undefined, (v: string) => boolean][] = [
			[draft.phone, validatePhone],
			[draft.nif, validateNif],
			[
				draft.cc,
				(v) => validateIdDocument(draft.idDocumentType ?? "CITIZEN_CARD", v, athleteDocument),
			],
			[
				draft.parent?.cc,
				(v) =>
					validateIdDocument(draft.parent?.idDocumentType ?? "CITIZEN_CARD", v, parentDocument),
			],
			[draft.zipCode, validateZipCode],
			[draft.parent?.email, validateEmail],
			[draft.parent?.phone, validatePhone],
			[draft.parent?.nif, validateNif],
		];
		return checks.some(([value, validate]) => value && !validate(value));
	}

	/** Saves one section's draft; the dialog closes when this resolves true. */
	async function saveDraft(draft: UpdateAthleteRequest | null): Promise<boolean> {
		if (!id || !draft) return false;
		if (hasValidationErrors(draft)) {
			setEditError(msg.formHasErrors);
			return false;
		}
		setEditError(null);
		try {
			const updated = await updateAthlete(id, cleanFormForSubmission(draft));
			setAthlete(updated);
			setForm(buildFormFromAthlete(updated));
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

	async function handleRestore() {
		if (!id) return;
		setRestoring(true);
		setError(null);
		try {
			await restoreAthlete(id);
			refreshAthlete();
		} catch (err) {
			setError(err instanceof Error ? err.message : t("common.requestError"));
		} finally {
			setRestoring(false);
		}
	}

	async function handleErase() {
		if (!id) return;
		setErasing(true);
		setEraseError(null);
		try {
			const outcome = await deleteAthletePermanently(id);
			if (outcome === "HARD_DELETED") {
				navigate(`${panelBase}/atletas`);
			} else {
				setShowEraseDialog(false);
				refreshAthlete();
			}
		} catch (err) {
			setEraseError(err instanceof Error ? err.message : t("admin.athletes.permanentDelete.error"));
		} finally {
			setErasing(false);
		}
	}

	// --- PDF handlers ---
	const hasFutsalEnrollment = athlete?.enrollmentHistory.some((e) =>
		e.selections.some((s) => s.sport === "Futsal"),
	);
	const futsalTeam = athleteTeams.find((t) => t.sport === "Futsal");
	const hasExameMedicoEligibility = athlete ? isEligibleForExameMedico(athlete.birthDate) : false;

	function modelo2DataOf(a: AthleteDetail): Modelo2Data {
		const futsalEnrollment = a.enrollmentHistory.find((e) =>
			e.selections.some((s) => s.sport === "Futsal"),
		);
		return {
			athleteName: a.name,
			birthDate: a.birthDate,
			gender: a.gender,
			nif: a.nif,
			cc: a.cc,
			idDocumentType: a.idDocumentType,
			address: a.address,
			zipCode: a.zipCode,
			city: a.city,
			phone: a.phone,
			parentName: a.parent.name,
			parentPhone: a.parent.phone,
			parentEmail: a.parent.email,
			parentRelation: a.parent.relation,
			parentCc: a.parent.cc,
			parentCcValidity: a.parent.ccValidity,
			jerseyNumber: futsalTeam?.jerseyNumber,
			season: futsalEnrollment?.season,
			level: futsalTeam?.level,
		};
	}

	function exameMedicoDataOf(a: AthleteDetail): ExameMedicoData {
		const team = futsalTeam ?? athleteTeams[0];
		return {
			athleteName: a.name,
			birthDate: a.birthDate,
			cc: a.cc,
			address: a.address,
			zipCode: a.zipCode,
			city: a.city,
			phone: a.phone,
			parentPhone: a.parent.phone,
			sport: team?.sport,
			level: team?.level,
		};
	}

	// --- Render ---
	if (loading) return <LoadingState />;
	if (error && !athlete) {
		return (
			<div>
				<BackLink onClick={goBack} className="mb-4">
					{t("common.back")}
				</BackLink>
				<Alert>{error}</Alert>
			</div>
		);
	}
	if (!athlete || !form) return null;

	const athleteId = id as string;
	const isArchived = !!athlete.deletedAt;
	const isErased = !!athlete.anonymizedAt;

	// The parent is asked for a new CC by email, only when the bell would: the CC is expired or expiring.
	const canRequestCc = !isArchived && !!athlete.ccStatus;
	const ccSending = ccRequest.sendingId === athleteId;
	const ccRequestLabel = athlete.ccRenewalRequestedAt
		? t("admin.athletes.ccRequest.resend")
		: t("admin.athletes.ccRequest.open");
	const askForCc = () =>
		ccRequest.ask({
			athleteId,
			athleteName: athlete.name,
			renewalRequestedAt: athlete.ccRenewalRequestedAt,
		});

	// An archived athlete is history: no enrolling, editing or team changes until restored. An erased
	// one is final.
	let menuActions: MenuAction[] | undefined;
	if (isErased) {
		menuActions = undefined;
	} else if (isArchived) {
		menuActions = [
			{
				key: "restore",
				label: t("common.restore"),
				icon: "unarchive",
				disabled: restoring,
				onSelect: handleRestore,
			},
			{
				key: "erase",
				label: t("admin.athletes.permanentDelete.open"),
				icon: "delete_forever",
				variant: "danger",
				onSelect: () => setShowEraseDialog(true),
			},
		];
	} else {
		menuActions = [
			{
				key: "physical",
				label: t("admin.athletes.physicalReport"),
				icon: "monitor_weight",
				onSelect: () => navigate(`${panelBase}/atletas/${athleteId}/fisico`),
			},
			{
				key: "enroll",
				label: t("admin.athletes.enroll"),
				icon: "how_to_reg",
				onSelect: () => navigate(`${panelBase}/inscricoes?athleteId=${athleteId}`),
			},
			{
				key: "guardian",
				label: t("admin.athletes.guardian.open"),
				icon: "family_restroom",
				onSelect: () => setShowGuardianDialog(true),
			},
			{
				key: "documents",
				label: t("admin.athletes.documentsBundle.open"),
				icon: "folder_zip",
				onSelect: () => setShowDocumentsDialog(true),
			},
			...(canRequestCc
				? [
						{
							key: "cc-request",
							label: ccRequestLabel,
							icon: "badge",
							disabled: ccSending,
							onSelect: askForCc,
						},
					]
				: []),
		];
	}

	const extraActions = isErased ? undefined : isArchived ? (
		<>
			<Button variant="danger" onClick={() => setShowEraseDialog(true)}>
				{t("admin.athletes.permanentDelete.open")}
			</Button>
			<Button onClick={handleRestore} loading={restoring} loadingText={t("common.saving")}>
				{t("common.restore")}
			</Button>
		</>
	) : (
		<>
			<Button
				variant="outline"
				onClick={() => navigate(`${panelBase}/atletas/${athleteId}/fisico`)}
			>
				{t("admin.athletes.physicalReport")}
			</Button>
			<Button
				variant="outline"
				onClick={() => navigate(`${panelBase}/inscricoes?athleteId=${athleteId}`)}
			>
				{t("admin.athletes.enroll")}
			</Button>
			<Button variant="outline" onClick={() => setShowGuardianDialog(true)}>
				{t("admin.athletes.guardian.open")}
			</Button>
			<Button variant="outline" onClick={() => setShowDocumentsDialog(true)}>
				{t("admin.athletes.documentsBundle.open")}
			</Button>
			{canRequestCc && (
				<Button
					variant="outline"
					onClick={askForCc}
					loading={ccSending}
					loadingText={t("admin.athletes.ccRequest.sending")}
				>
					{ccRequestLabel}
				</Button>
			)}
		</>
	);

	return (
		<AdminDetailPage
			backLabel={t("common.back")}
			onBack={goBack}
			title={shortName(athlete.name)}
			subtitle={`${athlete.gender === "M" ? t("data.genders.M") : t("data.genders.F")} · ${formatDate(athlete.birthDate)} · ${formatSchoolYear(athlete.schoolYear) || t("admin.athletes.noSchoolYear")}`}
			avatarInitial={initials(athlete.name)}
			avatarContent={
				readOnly ? (
					<Avatar
						initial={initials(athlete.name)}
						photoUrl={athlete.photoUrl}
						alt={athlete.name}
						expandable
					/>
				) : (
					<PhotoAvatar
						photoUrl={athlete.photoUrl}
						photoDocumentId={athlete.documents.find((d) => d.docType === "PHOTO")?.id}
						initial={initials(athlete.name)}
						name={athlete.name}
						entityType="ATHLETE"
						entityId={athleteId}
						onPhotoChange={() => refreshAthlete()}
					/>
				)
			}
			onDelete={isArchived ? undefined : () => setShowArchiveDialog(true)}
			deleteLabel={
				leaveSeason
					? t("admin.athletes.cancelSeason.action", { season: leaveSeason })
					: t("common.archive")
			}
			deleteIcon={leaveSeason ? "event_busy" : "archive"}
			error={error}
			extraActions={extraActions}
			readOnlyActions={
				isErased ? undefined : (
					<Button
						variant="outline"
						onClick={() => navigate(`${panelBase}/atletas/${athleteId}/fisico`)}
					>
						{t("admin.athletes.physicalReport")}
					</Button>
				)
			}
			menuActions={menuActions}
		>
			{isErased && (
				<Alert tone="info" className="mb-6">
					{t(`gendered.${genderKey(athlete.gender)}.erasedBanner`)}
				</Alert>
			)}
			{isArchived && !isErased && (
				<Alert tone="warning" className="mb-6">
					<p>
						{t(
							`gendered.${genderKey(athlete.gender)}.${ARCHIVED_BANNER[athlete.archivedReason ?? "unknown"]}`,
						)}
					</p>
					<p className="mt-1 text-xs">{t(`gendered.${genderKey(athlete.gender)}.restoreHint`)}</p>
				</Alert>
			)}

			{athlete.imageConsent !== true && !athlete.anonymizedAt && (
				<Alert tone="warning" className="mb-6">
					{t(
						athlete.imageConsent === false
							? "imageConsent.athleteRefused"
							: "imageConsent.athleteUnanswered",
					)}
				</Alert>
			)}

			{ccRequest.notice && (
				<Alert tone="info" className="mb-6">
					{ccRequest.notice.message}
				</Alert>
			)}
			{ccRequest.dialog}

			<DetailSection
				title={t("admin.athletes.form.personalData")}
				onEdit={isArchived ? undefined : personal.open}
			>
				<AthletePersonalFields
					form={form}
					editing={false}
					onChange={setForm}
					hideIdentity={readOnly}
				/>
			</DetailSection>

			<DetailSection
				title={t("admin.athletes.form.parent")}
				onEdit={isArchived ? undefined : guardian.open}
			>
				<p className="mb-4 text-sm font-medium text-primary">
					<EntityLink to={`${panelBase}/encarregados-educacao/${athlete.parent.id}`}>
						{t("admin.athletes.form.openParent")}
					</EntityLink>
				</p>
				<AthleteGuardianFields
					form={form}
					editing={false}
					onChange={setForm}
					hideIdentity={readOnly}
				/>
			</DetailSection>

			<EditDialog
				open={personal.isOpen}
				title={t("common.editSection", {
					section: t("admin.athletes.form.personalData").toLowerCase(),
				})}
				dirty={personal.dirty}
				error={editError}
				maxWidth="max-w-2xl"
				onSave={() => saveDraft(personal.draft)}
				onClose={() => {
					personal.close();
					setEditError(null);
				}}
			>
				{personal.draft && (
					<AthletePersonalFields
						form={personal.draft}
						editing
						onChange={personal.setDraft}
						inDialog
						documentOnFile={athleteDocument}
					/>
				)}
			</EditDialog>
			<EditDialog
				open={guardian.isOpen}
				title={t("common.editSection", {
					section: t("admin.athletes.form.parent").toLowerCase(),
				})}
				dirty={guardian.dirty}
				error={editError}
				maxWidth="max-w-2xl"
				onSave={() => saveDraft(guardian.draft)}
				onClose={() => {
					guardian.close();
					setEditError(null);
				}}
			>
				{guardian.draft && (
					<AthleteGuardianFields
						form={guardian.draft}
						editing
						onChange={guardian.setDraft}
						inDialog
						documentOnFile={parentDocument}
					/>
				)}
			</EditDialog>

			{!readOnly && (
				<DetailSection title={t("admin.athletes.coGuardians.title")}>
					<CoGuardianSection
						athleteId={athleteId}
						athleteName={athlete.name}
						mainParentId={athlete.parent.id}
						mainParentName={athlete.parent.name}
						editable={!isArchived}
						onGuardianChanged={refreshAthlete}
					/>
				</DetailSection>
			)}

			{!readOnly && (
				<DetailSection title={t("admin.coachFamily.coachTitle")}>
					<AthleteCoachSection
						athleteId={athleteId}
						athleteName={athlete.name}
						athleteGender={athlete.gender}
					/>
				</DetailSection>
			)}

			{!readOnly && !isArchived && (
				<>
					<DetailSection title={t("admin.athletes.sections.siblings")}>
						<SiblingsSection
							athlete={athlete}
							athleteId={athleteId}
							onUpdate={setAthlete}
							onError={(msg) => setError(msg)}
						/>
					</DetailSection>

					<DetailSection title={t("admin.athletes.sections.teams")}>
						<TeamsSection
							athlete={athlete}
							athleteId={athleteId}
							athleteTeams={athleteTeams}
							availableTeamsByActivity={availableTeamsByActivity}
							assigningTeam={assigningTeam}
							setAssigningTeam={setAssigningTeam}
							onTeamsChanged={refreshAthleteTeams}
							setError={setError}
						/>
					</DetailSection>
				</>
			)}

			{!isArchived && athleteTeams.some((team) => team.sessions > 0) && (
				<DetailSection title={t("admin.athletes.sections.attendance")}>
					<AttendanceSection teams={athleteTeams} />
				</DetailSection>
			)}

			{/* This season's paperwork, for athletes on teams that ask for it. */}
			{!isArchived && <SeasonPaperwork athleteId={athleteId} />}

			<DetailSection title={t("admin.athletes.sections.enrollmentHistory")}>
				<EnrollmentHistorySection
					history={athlete.enrollmentHistory}
					athleteGender={athlete.gender}
				/>
			</DetailSection>

			{!readOnly && (
				<DetailSection title={t("admin.athletes.sections.history")}>
					<AthleteHistorySection
						athleteId={athleteId}
						athleteGender={athlete.gender}
						refreshKey={athlete.deletedAt}
					/>
				</DetailSection>
			)}

			{!readOnly && (
				<>
					<DetailSection title={t("admin.athletes.sections.suspensions")}>
						<SuspensionSection
							targetType="athlete"
							targetId={athleteId}
							enrollmentOptions={athlete.enrollmentHistory
								.flatMap((e) => e.selections)
								.filter((s) => s.status === "ACTIVE")
								.map((s) => ({ enrollmentId: s.enrollmentId, label: `${s.sport} - ${s.level}` }))}
						/>
					</DetailSection>

					<DetailSection title={t("admin.athletes.sections.documents")}>
						<ul className="divide-y divide-border">
							<DocumentUpload
								entityType="ATHLETE"
								entityId={athleteId}
								docType="CITIZEN_CARD"
								label={t("admin.athletes.sections.citizenCard")}
								currentDocument={
									athlete.documents.find((d) => d.docType === "CITIZEN_CARD") as
										| DocumentInfo
										| undefined
								}
								onUploadComplete={() => refreshAthlete()}
								onDelete={() => refreshAthlete()}
							/>
						</ul>
					</DetailSection>

					<DetailSection title={t("admin.athletes.sections.payments")}>
						<AthletePaymentsSection athleteId={athleteId} />
					</DetailSection>

					<DetailSection title={t("admin.athletes.sections.equipment")}>
						<EquipmentOrdersSection athleteId={athleteId} />
					</DetailSection>
				</>
			)}

			{showArchiveDialog && (
				<ArchiveAthleteDialog
					athleteGender={athlete.gender}
					athleteId={athleteId}
					athleteName={athlete.name}
					season={leaveSeason}
					onClose={() => setShowArchiveDialog(false)}
					onArchived={() => {
						setShowArchiveDialog(false);
						refreshAthlete();
						refreshAthleteTeams();
					}}
				/>
			)}
			{showEraseDialog && (
				<TypedConfirmDialog
					title={t("admin.athletes.permanentDelete.title", { name: athlete.name })}
					confirmText={athlete.name}
					confirmLabel={t("admin.athletes.permanentDelete.confirm")}
					loading={erasing}
					error={eraseError}
					onConfirm={handleErase}
					onCancel={() => setShowEraseDialog(false)}
				>
					<p>{t(`gendered.${genderKey(athlete.gender)}.permanentDeleteBody`)}</p>
					<p className="font-medium text-status-danger-text">
						{t("admin.athletes.permanentDelete.irreversible")}
					</p>
				</TypedConfirmDialog>
			)}
			{showGuardianDialog && (
				<ChangeGuardianDialog
					athleteId={athleteId}
					currentParentId={athlete.parent.id}
					currentParentName={athlete.parent.name}
					onClose={() => setShowGuardianDialog(false)}
					onChanged={() => {
						setShowGuardianDialog(false);
						refreshAthlete();
					}}
				/>
			)}
			{showDocumentsDialog && (
				<AthleteDocumentsDialog
					athlete={athlete}
					modelo2={hasFutsalEnrollment ? modelo2DataOf(athlete) : null}
					exameMedico={hasExameMedicoEligibility ? exameMedicoDataOf(athlete) : null}
					onClose={() => setShowDocumentsDialog(false)}
				/>
			)}
		</AdminDetailPage>
	);
}
