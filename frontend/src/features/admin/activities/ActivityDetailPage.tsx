import { useCallback, useEffect, useState } from "react";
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
import { Button, EntityLink } from "@/components/ui";
import { usePanelBase, useReadOnly } from "@/contexts/ReadOnlyContext";
import { weekdayLabel } from "@/data/constants.ts";
import { AdminDetailPage } from "@/features/admin/shared/AdminDetailPage";
import { AthleteCountBadge } from "@/features/admin/shared/AthleteCountBadge";
import { DetailField } from "@/features/admin/shared/DetailField";
import { DetailSection } from "@/features/admin/shared/DetailSection";
import { t } from "@/i18n";
import { money } from "@/utils/money";
import { formatDate, formatSchoolYear } from "@/utils/schoolYear.ts";
import { ActivityDeleteDialog } from "./ActivityDeleteDialog";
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
	const [editing, setEditing] = useState(false);
	const [saving, setSaving] = useState(false);
	const [duplicating, setDuplicating] = useState(false);
	const [pendingOverlaps, setPendingOverlaps] = useState<SlotOverlap[] | null>(null);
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

	const resetForm = useCallback((act: AdminActivity) => reset(activityToForm(act)), [reset]);

	useEffect(() => {
		if (!id) return;
		setLoading(true);
		setError(null);

		Promise.all([fetchAdminActivity(id), fetchActivityAthletes(id)])
			.then(([act, enrolledAthletes]) => {
				setActivity(act);
				resetForm(act);
				setAthletes(enrolledAthletes);
			})
			.catch((err) =>
				setError(
					err.message ||
						t("common.errorGeneric", { action: t("common.errorActions.loadActivity") }),
				),
			)
			.finally(() => setLoading(false));
	}, [id, resetForm]);

	useEffect(() => {
		if (!editing) return;
		loadReferenceData();
	}, [editing, loadReferenceData]);

	function handleCancelEdit() {
		if (activity) resetForm(activity);
		setEditing(false);
		setError(null);
	}

	function handleSave() {
		if (!activity) return;
		const parsedBirthYears = parseBirthYears(birthYears);
		if (parsedBirthYears.error) {
			setError(parsedBirthYears.error);
			return;
		}
		if (!hasSlots(schedule)) {
			setError(t("admin.activities.form.scheduleRequired"));
			return;
		}
		if (!hasValidTimes(schedule)) {
			setError(t("admin.activities.form.scheduleInvalid"));
			return;
		}
		const overlaps = findOverlappingSlots(schedule);
		if (overlaps.length > 0) {
			setPendingOverlaps(overlaps);
			return;
		}
		void save(activity.id, parsedBirthYears.years);
	}

	async function save(activityId: string, years: number[]) {
		setPendingOverlaps(null);
		setSaving(true);
		setError(null);
		try {
			const updated = await updateActivity(activityId, {
				level,
				schedule: toScheduleRequest(schedule),
				coachId: coachId || undefined,
				kitName: kitName || undefined,
				price: Number.parseFloat(price),
				location,
				program,
				birthYears: years,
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
			resetForm(updated);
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
				onSave={() => navigate(`${panelBase}/atividades`)}
				onCancel={() => setDuplicating(false)}
			/>
		);
	}

	if (loading) return <p className="text-sm text-text-light">{t("common.loading")}</p>;

	if (error || !activity) {
		return (
			<div>
				<button
					type="button"
					onClick={() => navigate(`${panelBase}/atividades`)}
					className="mb-4 text-sm text-primary hover:underline cursor-pointer"
				>
					← {t("admin.activities.backToActivities")}
				</button>
				<p className="text-sm text-primary">{error ?? t("admin.activities.notFound")}</p>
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
				onBack={() => navigate(`${panelBase}/atividades`)}
				title={`${activity.sport} — ${activity.level}`}
				subtitle={subtitle}
				editing={editing}
				onEdit={() => setEditing(true)}
				onCancelEdit={handleCancelEdit}
				onSave={handleSave}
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
				saving={saving}
				error={error}
			>
				{editing ? (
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
				) : (
					<>
						<DetailSection title={t("admin.activities.detail.title")}>
							<div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
								<DetailField label={t("admin.activities.detail.sport")} value={activity.sport} />
								<DetailField label={t("admin.activities.detail.level")} value={activity.level} />
								<DetailField
									label={t("admin.activities.detail.price")}
									value={t("admin.activities.priceEurMonth", { price: money(activity.price) })}
								/>
								<DetailField
									label={t("admin.activities.detail.location")}
									value={activity.location}
								/>
								<DetailField
									label={t("admin.activities.detail.program")}
									value={activity.program}
								/>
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
										</a>
									</div>
								)}
							</div>
						</DetailSection>

						<DetailSection title={t("admin.activities.detail.enrolledAthletes")}>
							{athletes.length === 0 ? (
								<p className="text-sm text-text-light">
									{t("admin.activities.detail.noEnrolledAthletes")}
								</p>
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
												athletes.filter((a) => a.enrollmentStatus === "ACTIVE" && !a.suspended)
													.length
											}
											suspendedCount={
												athletes.filter((a) => a.enrollmentStatus === "ACTIVE" && a.suspended)
													.length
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
												render: (a) =>
													a.enrollmentStatus === "WAITLISTED" ? (
														<span className="inline-block whitespace-nowrap rounded bg-status-warning-bg px-1.5 py-0.5 text-[10px] font-medium text-status-warning-text">
															{t("admin.activities.detail.statusWaitlisted")}
														</span>
													) : (
														<span className="inline-block whitespace-nowrap rounded bg-status-success-bg px-1.5 py-0.5 text-[10px] font-medium text-status-success-text">
															{t("admin.activities.detail.statusConfirmed")}
														</span>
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
												render: (a) =>
													a.gender === "M" ? t("data.genders.M") : t("data.genders.F"),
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
					</>
				)}
			</AdminDetailPage>
			<ScheduleOverlapDialog
				overlaps={pendingOverlaps}
				onConfirm={() => activity && void save(activity.id, parseBirthYears(birthYears).years)}
				onCancel={() => setPendingOverlaps(null)}
			/>
			{showDeleteDialog && (
				<ActivityDeleteDialog
					activity={activity}
					warning={deleteWarning}
					error={deleteError}
					onConfirm={() =>
						runDelete(async () => {
							const result = await deleteActivity(activity.id);
							if (result.deleted) navigate(`${panelBase}/atividades`);
							else setDeleteWarning(result.message);
						})
					}
					onForceConfirm={() =>
						runDelete(async () => {
							await deleteActivity(activity.id, true);
							navigate(`${panelBase}/atividades`);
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
