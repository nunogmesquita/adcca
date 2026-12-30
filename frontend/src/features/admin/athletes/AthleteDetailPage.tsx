import { useCallback, useEffect, useState } from "react";
import { useLocation, useNavigate, useParams, useSearchParams } from "react-router";
import { deleteAthletePermanently, restoreAthlete } from "@/api/athleteLifecycle";
import {
	type AthleteDetail,
	type AthleteTeamMembership,
	fetchAthleteById,
	fetchAthleteTeams,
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
	EntityLink,
	editTitle,
	ICONS,
	LoadingState,
	type MenuAction,
	SectionEditDialog,
	showSuccess,
	TypedConfirmDialog,
	useSectionEdit,
} from "@/components/ui";
import { DetailSection } from "@/components/ui/DetailSection";
import { reportRequestFailure } from "@/components/ui/ErrorToast";
import { useActiveSeasonStatus } from "@/contexts/ActiveSeasonContext";
import { usePanelBase, useReadOnly } from "@/contexts/ReadOnlyContext";
import { genderLabel } from "@/data/constants";
import { EquipmentOrdersSection } from "@/features/admin/equipment/EquipmentOrdersSection";
import { AdminDetailPage } from "@/features/admin/shared/AdminDetailPage";
import { AthleteFields } from "@/features/admin/shared/AthleteFields";
import { GuardianFields } from "@/features/admin/shared/GuardianFields";
import {
	type AthleteValues,
	athleteProblem,
	athleteRequest,
	athleteValues,
	guardianProblem,
	guardianRequest,
	guardianValues,
} from "@/features/admin/shared/personValues";
import { SuspensionSection } from "@/features/admin/shared/SuspensionSection";
import { AvailabilityPanel } from "@/features/coach/components/AvailabilityPanel";
import { SeasonPaperwork } from "@/features/coach/components/SeasonPaperwork";
import { EMD, MODELO2 } from "@/features/coach/physical/paperwork";
import { useCcRenewalRequest } from "@/hooks/useCcRenewalRequest";
import { t } from "@/i18n";
import { exameMedicoFields, modelo2Fields } from "@/utils/athleteForms";
import { formatDate } from "@/utils/dateUtils";
import { errorMessage } from "@/utils/errorMessage";
import { type ExameMedicoData, isEligibleForExameMedico } from "@/utils/fillExameMedico";
import type { Modelo2Data } from "@/utils/fillModelo2";
import { genderKey } from "@/utils/genderKey";
import { idDocumentOnFile } from "@/utils/idDocuments";
import { initials } from "@/utils/initials";
import { formatSchoolYear } from "@/utils/schoolYear";
import { shortName } from "@/utils/shortName";
import { ArchiveAthleteDialog } from "./components/ArchiveAthleteDialog";
import { AthleteCoachSection } from "./components/AthleteCoachSection";
import { AthleteDocumentsDialog } from "./components/AthleteDocumentsDialog";
import { AthleteHistorySection } from "./components/AthleteHistorySection";
import { AthletePaymentsSection } from "./components/AthletePaymentsSection";
import { AttendanceSection } from "./components/AttendanceSection";
import { ChangeGuardianDialog } from "./components/ChangeGuardianDialog";
import { CoGuardianSection } from "./components/CoGuardianSection";
import { EnrollmentHistorySection } from "./components/EnrollmentHistorySection";
import { PaperworkMenu } from "./components/PaperworkMenu";
import { SiblingsSection } from "./components/SiblingsSection";
import { TeamsSection } from "./components/TeamsSection";

// --- Form helpers ---

const ARCHIVED_BANNER = {
	ADMIN_ARCHIVED: "archivedByAdmin",
	PARENT_REMOVED_ACTIVITIES: "archivedByParent",
	NO_LIVE_ENROLLMENTS: "archivedNoEnrollments",
	unknown: "archivedUnknown",
} as const;

/** The athlete's own data on this page, which also asks for the image consent. */
function personalValues(athlete: AthleteDetail): AthleteValues {
	return { ...athleteValues(athlete), imageConsent: athlete.imageConsent ?? null };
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
	const [restoring, setRestoring] = useState(false);
	const [showArchiveDialog, setShowArchiveDialog] = useState(false);
	const [showGuardianDialog, setShowGuardianDialog] = useState(false);
	const [showEraseDialog, setShowEraseDialog] = useState(false);
	const [error, setError] = useState<string | null>(null);
	const personal = useSectionEdit(athlete && personalValues(athlete));
	const guardian = useSectionEdit(athlete && guardianValues(athlete.parent));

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
			.then(setAthlete)
			.catch(() => setError(t("admin.athletes.notFound")))
			.finally(() => setLoading(false));
	}, [id]);

	function refreshAthlete() {
		if (!id) return;
		fetchAthleteById(id).then(setAthlete).catch(reportRequestFailure);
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
	async function handleRestore() {
		if (!id) return;
		setRestoring(true);
		setError(null);
		try {
			await restoreAthlete(id);
			refreshAthlete();
		} catch (err) {
			setError(errorMessage(err, t("common.requestError")));
		} finally {
			setRestoring(false);
		}
	}

	async function handleErase() {
		if (!id) return;
		const outcome = await deleteAthletePermanently(id);
		if (outcome === "HARD_DELETED") {
			navigate(`${panelBase}/atletas`);
		} else {
			setShowEraseDialog(false);
			refreshAthlete();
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
			...modelo2Fields(a),
			jerseyNumber: futsalTeam?.jerseyNumber,
			season: futsalEnrollment?.season,
			level: futsalTeam?.level,
		};
	}

	function exameMedicoDataOf(a: AthleteDetail): ExameMedicoData {
		const team = futsalTeam ?? athleteTeams[0];
		return {
			...exameMedicoFields(a),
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
	if (!athlete) return null;

	const athleteId = id as string;
	const isArchived = !!athlete.deletedAt;
	const isErased = !!athlete.anonymizedAt;
	const personalTitle = t("admin.athletes.form.personalData");
	const guardianTitle = t("admin.athletes.form.parent");
	const athleteDocument = idDocumentOnFile(athlete);
	const guardianDocument = idDocumentOnFile(athlete.parent);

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
				icon: ICONS.download,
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
				size="sm"
				onClick={() => navigate(`${panelBase}/inscricoes?athleteId=${athleteId}`)}
			>
				{t("admin.athletes.enroll")}
			</Button>
			<Button variant="outline" size="sm" onClick={() => setShowGuardianDialog(true)}>
				{t("admin.athletes.guardian.open")}
			</Button>
			<Button variant="outline" size="sm" onClick={() => setShowDocumentsDialog(true)}>
				{t("admin.athletes.documentsBundle.open")}
			</Button>
			{canRequestCc && (
				<Button
					variant="outline"
					size="sm"
					onClick={askForCc}
					loading={ccSending}
					loadingText={t("admin.athletes.ccRequest.sending")}
				>
					{ccRequestLabel}
				</Button>
			)}
		</>
	);

	const paperworkMenus = (stacked: boolean) => (
		<>
			<PaperworkMenu paperwork={EMD} athleteId={athleteId} stacked={stacked} />
			<PaperworkMenu paperwork={MODELO2} athleteId={athleteId} stacked={stacked} />
		</>
	);

	return (
		<AdminDetailPage
			backLabel={t("common.back")}
			onBack={goBack}
			title={shortName(athlete.name)}
			subtitle={`${genderLabel(athlete.gender)} · ${formatDate(athlete.birthDate)} · ${formatSchoolYear(athlete.schoolYear) || t("admin.athletes.noSchoolYear")}`}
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
			menuActions={menuActions}
			pinnedActions={isArchived ? undefined : paperworkMenus}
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

			{readOnly && !isArchived && <AvailabilityPanel athleteId={athleteId} />}

			<DetailSection title={personalTitle} onEdit={isArchived ? undefined : personal.open}>
				<AthleteFields value={personalValues(athlete)} forCoach={readOnly} />
			</DetailSection>

			<DetailSection title={guardianTitle} onEdit={isArchived ? undefined : guardian.open}>
				<p className="mb-4 text-sm font-medium text-primary">
					<EntityLink to={`${panelBase}/encarregados-educacao/${athlete.parent.id}`}>
						{t("admin.athletes.form.openParent")}
					</EntityLink>
				</p>
				<GuardianFields value={guardianValues(athlete.parent)} forCoach={readOnly} />
			</DetailSection>

			<SectionEditDialog
				edit={personal}
				title={editTitle(personalTitle)}
				maxWidth="max-w-2xl"
				check={(draft) => athleteProblem(draft, athleteDocument)}
				onSave={async (draft) =>
					setAthlete(
						await updateAthlete(athleteId, {
							...athleteRequest(draft),
							imageConsent: draft.imageConsent ?? undefined,
						}),
					)
				}
			>
				{(draft, setDraft) => (
					<AthleteFields
						value={draft}
						onChange={setDraft}
						documentOnFile={athleteDocument}
						inDialog
					/>
				)}
			</SectionEditDialog>
			<SectionEditDialog
				edit={guardian}
				title={editTitle(guardianTitle)}
				maxWidth="max-w-2xl"
				check={(draft) => guardianProblem(draft, guardianDocument)}
				onSave={async (draft) =>
					setAthlete(
						await updateAthlete(athleteId, {
							...athleteRequest(personalValues(athlete)),
							parent: guardianRequest(draft),
						}),
					)
				}
			>
				{(draft, setDraft) => (
					<GuardianFields
						value={draft}
						onChange={setDraft}
						documentOnFile={guardianDocument}
						inDialog
					/>
				)}
			</SectionEditDialog>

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
					<AthleteCoachSection athlete={athlete} />
				</DetailSection>
			)}

			{!readOnly && !isArchived && (
				<>
					<DetailSection title={t("admin.athletes.sections.siblings")}>
						<SiblingsSection athlete={athlete} onUpdate={setAthlete} />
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

			{readOnly && !isArchived && athleteTeams.some((team) => team.sessions > 0) && (
				<DetailSection title={t("admin.athletes.sections.attendance")}>
					<AttendanceSection teams={athleteTeams} />
				</DetailSection>
			)}

			{/* The admin has it as buttons at the top. */}
			{readOnly && !isArchived && <SeasonPaperwork athleteId={athleteId} />}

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
