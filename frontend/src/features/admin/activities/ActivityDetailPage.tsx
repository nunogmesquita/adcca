import { useEffect, useRef, useState } from "react";
import { useNavigate, useParams } from "react-router";
import {
	type ActivityEnrolledAthlete,
	type AdminActivity,
	deleteActivity,
	fetchActivityAthletes,
	fetchAdminActivity,
	updateActivity,
} from "@/api/admin.ts";
import { ResponsiveTable } from "@/components/table/ResponsiveTable";
import {
	Alert,
	BackLink,
	Button,
	EditDialog,
	EmptyState,
	EntityLink,
	ICONS,
	Icon,
	LoadingState,
} from "@/components/ui";
import { DetailField } from "@/components/ui/DetailField";
import { DetailSection } from "@/components/ui/DetailSection";
import { StatusBadge } from "@/components/ui/StatusBadge";
import { usePanelBase, useReadOnly } from "@/contexts/ReadOnlyContext";
import { weekdayLabel } from "@/data/constants.ts";
import { AdminDetailPage } from "@/features/admin/shared/AdminDetailPage";
import { AthleteCountBadge } from "@/features/admin/shared/AthleteCountBadge";
import { t } from "@/i18n";
import { formatDate } from "@/utils/dateUtils";
import { money } from "@/utils/money";
import { formatSchoolYear } from "@/utils/schoolYear";
import { ActivityDeleteDialog } from "./ActivityDeleteDialog";
import { activitiesUrl } from "./activitiesUrl";
import { formatBirthYears, parseBirthYears } from "./birthYears";
import { CreateActivityForm } from "./CreateActivityForm";
import { ActivityFormFields } from "./components/ActivityFormFields";
import { ScheduleOverlapDialog } from "./components/ScheduleOverlapDialog";
import { EmailParentsButton } from "./EmailParentsButton";
import {
	findOverlappingSlots,
	hasSlots,
	hasValidTimes,
	newScheduleEntry,
	type SlotOverlap,
	toScheduleRequest,
} from "./scheduleEntries";
import { type ActivityFormValues, useActivityFormState } from "./useActivityFormState";

/** The form values as text, to tell whether the dialog changed anything (a Set does not stringify). */
function formKey(values: ActivityFormValues): string {
	return JSON.stringify({
		...values,
		schedule: toScheduleRequest(values.schedule),
		selectedSchoolYears: [...values.selectedSchoolYears].sort(),
	});
}

function activityToForm(activity: AdminActivity): ActivityFormValues {
	return {
		level: activity.level,
		schedule: activity.schedule.map(newScheduleEntry),
		coachId: activity.coachId ?? "",
		kitName: activity.kitName ?? "",
		price: String(activity.price),
		location: activity.location,
		program: activity.program,
		birthYears: formatBirthYears(activity.birthYears),
		selectedSchoolYears: new Set(activity.schoolYears),
		startDate: activity.startDate || "",
		note: activity.note || "",
		insuranceFee: activity.insuranceFee != null ? String(activity.insuranceFee) : "",
		annualEnrollmentFee:
			activity.annualEnrollmentFee != null ? String(activity.annualEnrollmentFee) : "",
		whatsappGroupLink: activity.whatsappGroupLink || "",
		googleCalendarLink: activity.googleCalendarLink || "",
		maxAthletes: activity.maxAthletes != null ? String(activity.maxAthletes) : "",
		waitlistEnabled: activity.waitlistEnabled,
	};
}

export function ActivityDetailPage() {
	const readOnly = useReadOnly();
	const { id } = useParams<{ id: string }>();
	const navigate = useNavigate();
	const panelBase = usePanelBase();
	const [activity, setActivity] = useState<AdminActivity | null>(null);
	const [athletes, setAthletes] = useState<ActivityEnrolledAthlete[]>([]);
	const [loading, setLoading] = useState(true);
	// The form as it was when the edit dialog opened; null while it is closed.
	const [openedKey, setOpenedKey] = useState<string | null>(null);
	const [editError, setEditError] = useState<string | null>(null);
	const [duplicating, setDuplicating] = useState(false);
	const [pendingOverlaps, setPendingOverlaps] = useState<SlotOverlap[] | null>(null);
	// Settles the save that waits on the overlap question: true to save anyway.
	const overlapAnswer = useRef<((saveAnyway: boolean) => void) | null>(null);
	const [error, setError] = useState<string | null>(null);
	const [showDeleteDialog, setShowDeleteDialog] = useState(false);
	const [deleteWarning, setDeleteWarning] = useState<string | null>(null);
	const [deleteError, setDeleteError] = useState<string | null>(null);

	const {
		level,
		setLevel,
		schedule,
		setSchedule,
		coachId,
		setCoachId,
		kitName,
		setKitName,
		price,
		setPrice,
		location,
		setLocation,
		program,
		setProgram,
		birthYears,
		setBirthYears,
		selectedSchoolYears,
		setSelectedSchoolYears,
		startDate,
		setStartDate,
		note,
		setNote,
		insuranceFee,
		setInsuranceFee,
		annualEnrollmentFee,
		setAnnualEnrollmentFee,
		whatsappGroupLink,
		setWhatsappGroupLink,
		googleCalendarLink,
		setGoogleCalendarLink,
		maxAthletes,
		setMaxAthletes,
		waitlistEnabled,
		setWaitlistEnabled,
		sports,
		setSports,
		locations,
		programs,
		coaches,
		setCoaches,
		kits,
		reset,
		loadReferenceData,
	} = useActivityFormState();

	useEffect(() => {
		if (!id) return;
		setLoading(true);
		setError(null);

		Promise.all([fetchAdminActivity(id), fetchActivityAthletes(id)])
			.then(([act, enrolledAthletes]) => {
				setActivity(act);
				setAthletes(enrolledAthletes);
			})
			.catch((err) =>
				setError(
					err.message ||
						t("common.errorGeneric", { action: t("common.errorActions.loadActivity") }),
				),
			)
			.finally(() => setLoading(false));
	}, [id]);

	const formValues: ActivityFormValues = {
		level,
		schedule,
		coachId,
		kitName,
		price,
		location,
		program,
		birthYears,
		selectedSchoolYears,
		startDate,
		note,
		insuranceFee,
		annualEnrollmentFee,
		whatsappGroupLink,
		googleCalendarLink,
		maxAthletes,
		waitlistEnabled,
	};

	function openEdit() {
		if (!activity) return;
		const values = activityToForm(activity);
		reset(values);
		setOpenedKey(formKey(values));
		setEditError(null);
		loadReferenceData();
	}

	function closeEdit() {
		setOpenedKey(null);
		setEditError(null);
	}

	/** Asks whether to keep overlapping slots; resolves true to save anyway. */
	function confirmOverlaps(overlaps: SlotOverlap[]): Promise<boolean> {
		return new Promise((resolve) => {
			overlapAnswer.current = resolve;
			setPendingOverlaps(overlaps);
		});
	}

	function answerOverlaps(saveAnyway: boolean) {
		overlapAnswer.current?.(saveAnyway);
		overlapAnswer.current = null;
		setPendingOverlaps(null);
	}

	/** Saves the edit dialog; it closes when this resolves true. */
	async function saveEdit(): Promise<boolean> {
		if (!activity) return false;
		const parsedBirthYears = parseBirthYears(birthYears);
		if (parsedBirthYears.error) {
			setEditError(parsedBirthYears.error);
			return false;
		}
		if (!hasSlots(schedule)) {
			setEditError(t("admin.activities.form.scheduleRequired"));
			return false;
		}
		if (!hasValidTimes(schedule)) {
			setEditError(t("admin.activities.form.scheduleInvalid"));
			return false;
		}
		const overlaps = findOverlappingSlots(schedule);
		if (overlaps.length > 0 && !(await confirmOverlaps(overlaps))) return false;
		setEditError(null);
		try {
			const updated = await updateActivity(activity.id, {
				level,
				schedule: toScheduleRequest(schedule),
				coachId: coachId || undefined,
				kitName: kitName || undefined,
				price: Number.parseFloat(price),
				location,
				program,
				birthYears: parsedBirthYears.years,
				schoolYears: [...selectedSchoolYears],
				startDate: startDate || undefined,
				note: note || undefined,
				insuranceFee: insuranceFee ? Number.parseFloat(insuranceFee) : undefined,
				annualEnrollmentFee: annualEnrollmentFee
					? Number.parseFloat(annualEnrollmentFee)
					: undefined,
				whatsappGroupLink: whatsappGroupLink.trim() || undefined,
				googleCalendarLink: googleCalendarLink.trim() || undefined,
				maxAthletes: maxAthletes ? Number.parseInt(maxAthletes, 10) : undefined,
				waitlistEnabled,
			});
			setActivity(updated);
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

	async function runDelete(action: () => Promise<void>) {
		setDeleteError(null);
		try {
			await action();
		} catch (err) {
			setDeleteError(
				err instanceof Error
					? err.message
					: t("common.errorGeneric", { action: t("common.errorActions.delete") }),
			);
		}
	}

	if (duplicating && activity) {
		return (
			<CreateActivityForm
				season={activity.season}
				prefill={{ ...activityToForm(activity), sport: activity.sport, schedule: [] }}
				onSave={() => navigate(activitiesUrl(panelBase, activity?.season))}
				onCancel={() => setDuplicating(false)}
			/>
		);
	}

	if (loading) return <LoadingState />;

	if (error || !activity) {
		return (
			<div>
				<BackLink
					onClick={() => navigate(activitiesUrl(panelBase, activity?.season))}
					className="mb-4"
				>
					{t("admin.activities.backToActivities")}
				</BackLink>
				<Alert>{error ?? t("admin.activities.notFound")}</Alert>
			</div>
		);
	}

	const subtitle = [
		t("admin.activities.seasonPrefix", { season: activity.season }),
		activity.schedule
			.map((s) => `${weekdayLabel(s.weekday)} ${s.startTime}-${s.endTime}`)
			.join(", "),
		activity.coach,
	]
		.filter(Boolean)
		.join(" · ");

	return (
		<>
			<AdminDetailPage
				backLabel={t("admin.activities.backToActivities")}
				onBack={() => navigate(activitiesUrl(panelBase, activity?.season))}
				title={`${activity.sport} — ${activity.level}`}
				subtitle={subtitle}
				onDelete={() => setShowDeleteDialog(true)}
				menuActions={[
					{
						key: "duplicate",
						label: t("admin.activities.form.duplicate"),
						icon: "content_copy",
						onSelect: () => setDuplicating(true),
					},
				]}
				extraActions={
					<Button variant="outline" onClick={() => setDuplicating(true)}>
						{t("admin.activities.form.duplicate")}
					</Button>
				}
				error={error}
			>
				<DetailSection title={t("admin.activities.detail.title")} onEdit={openEdit}>
					<div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
						<DetailField label={t("admin.activities.detail.sport")} value={activity.sport} />
						<DetailField label={t("admin.activities.detail.level")} value={activity.level} />
						<DetailField
							label={t("admin.activities.detail.price")}
							value={t("admin.activities.priceEurMonth", { price: money(activity.price) })}
						/>
						<DetailField label={t("admin.activities.detail.location")} value={activity.location} />
						<DetailField label={t("admin.activities.detail.program")} value={activity.program} />
						<DetailField
							label={t("admin.activities.detail.coach")}
							value={
								activity.coach && activity.coachId && !readOnly ? (
									<EntityLink to={`/admin/equipa-tecnica/${activity.coachId}`}>
										{activity.coach}
									</EntityLink>
								) : (
									(activity.coach ?? t("admin.activities.coachTbd"))
								)
							}
						/>
						<DetailField
							label={t("admin.activities.detail.kit")}
							value={activity.kitName ?? t("admin.activities.detail.noKit")}
						/>
						<DetailField
							label={t("admin.activities.detail.schedule")}
							value={
								activity.schedule.length > 0
									? activity.schedule
											.map((s) => `${weekdayLabel(s.weekday)} ${s.startTime}-${s.endTime}`)
											.join(", ")
									: t("admin.activities.detail.empty")
							}
						/>
						<DetailField
							label={t("admin.activities.detail.birthYears")}
							value={
								activity.birthYears.length > 0
									? activity.birthYears.join(", ")
									: t("admin.activities.detail.empty")
							}
						/>
						<DetailField
							label={t("admin.activities.detail.schoolYears")}
							value={
								activity.schoolYears.length > 0
									? activity.schoolYears.map((sy) => formatSchoolYear(sy)).join(", ")
									: t("admin.activities.detail.empty")
							}
						/>
						<DetailField
							label={t("admin.activities.detail.startDate")}
							value={
								activity.startDate
									? formatDate(activity.startDate)
									: t("admin.activities.detail.empty")
							}
						/>
						<DetailField
							label={t("admin.activities.detail.maxAthletes")}
							value={
								activity.maxAthletes != null
									? String(activity.maxAthletes)
									: t("admin.activities.detail.noMaxAthletes")
							}
						/>
						<DetailField
							label={t("admin.activities.detail.waitlist")}
							value={
								activity.waitlistEnabled
									? t("admin.activities.detail.waitlistOn")
									: t("admin.activities.detail.waitlistOff")
							}
						/>
						{activity.insuranceFee != null && (
							<DetailField
								label={t("admin.activities.detail.insurance")}
								value={t("admin.activities.priceEur", { price: money(activity.insuranceFee) })}
							/>
						)}
						{activity.annualEnrollmentFee != null && (
							<DetailField
								label={t("admin.activities.detail.annualFee")}
								value={t("admin.activities.priceEur", {
									price: money(activity.annualEnrollmentFee),
								})}
							/>
						)}
						{activity.note && (
							<DetailField label={t("admin.activities.detail.note")} value={activity.note} />
						)}
						{activity.whatsappGroupLink && (
							<div>
								<p className="text-xs text-text-light">
									{t("admin.activities.detail.whatsappLink")}
								</p>
								<a
									href={activity.whatsappGroupLink}
									target="_blank"
									rel="noopener noreferrer"
									className="text-sm text-primary hover:underline break-all"
								>
									{t("admin.activities.detail.whatsappOpen")}
									<Icon name={ICONS.openExternal} size={14} className="ml-1 align-middle" />
								</a>
							</div>
						)}
						{activity.googleCalendarLink && (
							<div>
								<p className="text-xs text-text-light">
									{t("admin.activities.detail.calendarLink")}
								</p>
								<a
									href={activity.googleCalendarLink}
									target="_blank"
									rel="noopener noreferrer"
									className="text-sm text-primary hover:underline break-all"
								>
									{t("admin.activities.detail.calendarOpen")}
									<Icon name={ICONS.openExternal} size={14} className="ml-1 align-middle" />
								</a>
							</div>
						)}
					</div>
				</DetailSection>

				<DetailSection title={t("admin.activities.detail.enrolledAthletes")}>
					{athletes.length === 0 ? (
						<EmptyState
							variant="section"
							message={t("admin.activities.detail.noEnrolledAthletes")}
						/>
					) : (
						<div className="overflow-x-auto">
							<div className="mb-4">
								<EmailParentsButton
									athletes={athletes}
									sport={activity.sport}
									level={activity.level}
								/>
							</div>
							<div className="mb-3 flex flex-wrap items-center gap-3">
								<AthleteCountBadge
									activeCount={
										athletes.filter((a) => a.enrollmentStatus === "ACTIVE" && !a.suspended).length
									}
									suspendedCount={
										athletes.filter((a) => a.enrollmentStatus === "ACTIVE" && a.suspended).length
									}
								/>
								{activity.maxAthletes != null && (
									<span className="text-xs text-text-light">
										{t("admin.activities.detail.capacityInfo", {
											confirmed: String(
												athletes.filter((a) => a.enrollmentStatus === "ACTIVE").length,
											),
											max: String(activity.maxAthletes),
										})}
									</span>
								)}
								{athletes.some((a) => a.enrollmentStatus === "WAITLISTED") && (
									<span className="text-xs text-text-light">
										{t("admin.activities.detail.waitlistCount", {
											count: String(
												athletes.filter((a) => a.enrollmentStatus === "WAITLISTED").length,
											),
										})}
									</span>
								)}
							</div>
							<ResponsiveTable
								columns={[
									{
										key: "name",
										label: t("admin.activities.detail.colName"),
										render: (a) => (
											<span className="inline-flex flex-wrap items-center gap-1.5 font-medium text-primary">
												{a.athleteName}
												{a.suspended && (
													<span
														className="inline-block rounded bg-status-danger-bg px-1.5 py-0.5 text-[10px] font-medium text-status-danger-text"
														title={t("admin.shared.statusSuspended")}
													>
														{t("admin.shared.statusSuspended")}
													</span>
												)}
											</span>
										),
									},
									{
										key: "status",
										label: t("admin.activities.detail.colStatus"),
										card: "badge",
										render: (a) => (
											<StatusBadge
												kind="enrollment"
												status={a.enrollmentStatus === "WAITLISTED" ? "WAITLISTED" : "ACTIVE"}
												className="whitespace-nowrap"
											/>
										),
									},
									{
										key: "parent",
										label: t("admin.activities.detail.colParent"),
										card: "subtitle",
										render: (a) => a.parentName,
									},
									{
										key: "birth",
										label: t("admin.activities.detail.colBirth"),
										card: "meta",
										render: (a) => formatDate(a.birthDate),
									},
									{
										key: "gender",
										label: t("admin.activities.detail.colGender"),
										card: "meta",
										render: (a) => (a.gender === "M" ? t("data.genders.M") : t("data.genders.F")),
									},
									{
										key: "schoolYear",
										label: t("admin.activities.detail.colSchoolYear"),
										card: "meta",
										render: (a) => formatSchoolYear(a.schoolYear),
									},
								]}
								rows={athletes}
								rowKey={(a) => a.athleteId}
								onRowClick={(a) => navigate(`${panelBase}/atletas/${a.athleteId}`)}
								rowClassName={(a) => (a.suspended ? "opacity-60" : "")}
							/>
						</div>
					)}
				</DetailSection>
			</AdminDetailPage>
			<EditDialog
				open={openedKey !== null}
				title={t("common.editSection", {
					section: t("admin.activities.detail.title").toLowerCase(),
				})}
				dirty={openedKey !== null && formKey(formValues) !== openedKey}
				error={editError}
				maxWidth="max-w-2xl"
				onSave={saveEdit}
				onClose={closeEdit}
			>
				<ActivityFormFields
					isEdit
					sport={activity.sport}
					setSport={() => {}}
					level={level}
					setLevel={setLevel}
					schedule={schedule}
					setSchedule={setSchedule}
					coachId={coachId}
					setCoachId={setCoachId}
					kitName={kitName}
					setKitName={setKitName}
					price={price}
					setPrice={setPrice}
					location={location}
					setLocation={setLocation}
					program={program}
					setProgram={setProgram}
					birthYears={birthYears}
					setBirthYears={setBirthYears}
					selectedSchoolYears={selectedSchoolYears}
					setSelectedSchoolYears={setSelectedSchoolYears}
					startDate={startDate}
					setStartDate={setStartDate}
					note={note}
					setNote={setNote}
					insuranceFee={insuranceFee}
					setInsuranceFee={setInsuranceFee}
					annualEnrollmentFee={annualEnrollmentFee}
					setAnnualEnrollmentFee={setAnnualEnrollmentFee}
					whatsappGroupLink={whatsappGroupLink}
					setWhatsappGroupLink={setWhatsappGroupLink}
					googleCalendarLink={googleCalendarLink}
					setGoogleCalendarLink={setGoogleCalendarLink}
					maxAthletes={maxAthletes}
					setMaxAthletes={setMaxAthletes}
					waitlistEnabled={waitlistEnabled}
					setWaitlistEnabled={setWaitlistEnabled}
					sports={sports}
					setSports={setSports}
					locations={locations}
					programs={programs}
					coaches={coaches}
					kits={kits}
					setCoaches={setCoaches}
				/>
			</EditDialog>
			<ScheduleOverlapDialog
				overlaps={pendingOverlaps}
				onConfirm={() => answerOverlaps(true)}
				onCancel={() => answerOverlaps(false)}
			/>
			{showDeleteDialog && (
				<ActivityDeleteDialog
					activity={activity}
					warning={deleteWarning}
					error={deleteError}
					onConfirm={() =>
						runDelete(async () => {
							const result = await deleteActivity(activity.id);
							if (result.deleted) navigate(activitiesUrl(panelBase, activity?.season));
							else setDeleteWarning(result.message);
						})
					}
					onForceConfirm={() =>
						runDelete(async () => {
							await deleteActivity(activity.id, true);
							navigate(activitiesUrl(panelBase, activity?.season));
						})
					}
					onCancel={() => {
						setShowDeleteDialog(false);
						setDeleteWarning(null);
						setDeleteError(null);
					}}
				/>
			)}
		</>
	);
}
