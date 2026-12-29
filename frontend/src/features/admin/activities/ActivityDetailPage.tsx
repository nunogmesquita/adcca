import { useEffect, useState } from "react";
import { useNavigate, useParams } from "react-router";
import {
	type ActivityEnrolledAthlete,
	type AdminActivity,
	fetchActivityAthletes,
	fetchAdminActivity,
	updateActivity,
} from "@/api/activities";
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
import { errorMessage } from "@/utils/errorMessage";
import { genderKey } from "@/utils/genderKey";
import { money } from "@/utils/money";
import { formatSchoolYear } from "@/utils/schoolYear";
import { ActivityDeleteDialog } from "./ActivityDeleteDialog";
import { activitiesUrl } from "./activitiesUrl";
import {
	activityFormError,
	activityFormKey,
	activityToForm,
	toActivityRequest,
} from "./activityForm";
import { CreateActivityForm } from "./CreateActivityForm";
import { ActivityFormFields } from "./components/ActivityFormFields";
import { courtShareLabel } from "./courtShare";
import { EmailParentsButton } from "./EmailParentsButton";
import { useActivityForm } from "./useActivityForm";
import { useOverlapQuestion } from "./useOverlapQuestion";

/** "Segunda 18:00-19:00 (meio campo), Quarta 18:00-19:00" */
function scheduleText(schedule: AdminActivity["schedule"]): string {
	return schedule
		.map((s) => {
			const slot = `${weekdayLabel(s.weekday)} ${s.startTime}-${s.endTime}`;
			return s.courtShare ? `${slot} (${courtShareLabel(s.courtShare).toLowerCase()})` : slot;
		})
		.join(", ");
}

function LinkField({ label, href, text }: Readonly<{ label: string; href: string; text: string }>) {
	return (
		<DetailField
			label={label}
			value={
				<a
					href={href}
					target="_blank"
					rel="noopener noreferrer"
					className="text-primary hover:underline break-all"
				>
					{text}
					<Icon name={ICONS.openExternal} size={14} className="ml-1 align-middle" />
				</a>
			}
		/>
	);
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
	const [error, setError] = useState<string | null>(null);
	const [showDeleteDialog, setShowDeleteDialog] = useState(false);

	const form = useActivityForm();
	const { values } = form;
	const { keepsOverlaps, overlapQuestion } = useOverlapQuestion();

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

	function openEdit() {
		if (!activity) return;
		const current = activityToForm(activity);
		form.change(current);
		setOpenedKey(activityFormKey(current));
		setEditError(null);
		form.loadLists();
	}

	function closeEdit() {
		setOpenedKey(null);
		setEditError(null);
	}

	/** Saves the edit dialog; it closes when this resolves true. */
	async function saveEdit(): Promise<boolean> {
		if (!activity) return false;
		const problem = activityFormError(values);
		setEditError(problem);
		if (problem || !(await keepsOverlaps(values.schedule))) return false;
		try {
			const updated = await updateActivity(activity.id, toActivityRequest(values));
			setActivity(updated);
			return true;
		} catch (err) {
			setEditError(
				errorMessage(err, t("common.errorGeneric", { action: t("common.errorActions.save") })),
			);
			return false;
		}
	}

	if (duplicating && activity) {
		return (
			<CreateActivityForm
				season={activity.season}
				prefill={{ ...activityToForm(activity), schedule: [] }}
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
		scheduleText(activity.schedule),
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
							value={scheduleText(activity.schedule) || t("admin.activities.detail.empty")}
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
							<LinkField
								label={t("admin.activities.detail.whatsappLink")}
								href={activity.whatsappGroupLink}
								text={t("admin.activities.detail.whatsappOpen")}
							/>
						)}
						{activity.googleCalendarLink && (
							<LinkField
								label={t("admin.activities.detail.calendarLink")}
								href={activity.googleCalendarLink}
								text={t("admin.activities.detail.calendarOpen")}
							/>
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
														title={t(`gendered.${genderKey(a.gender)}.suspended`)}
													>
														{t(`gendered.${genderKey(a.gender)}.suspended`)}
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
								rowHref={(a) => `${panelBase}/atletas/${a.athleteId}`}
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
				dirty={openedKey !== null && activityFormKey(values) !== openedKey}
				error={editError}
				maxWidth="max-w-2xl"
				onSave={saveEdit}
				onClose={closeEdit}
			>
				<ActivityFormFields form={form} isEdit />
			</EditDialog>
			{overlapQuestion}
			{showDeleteDialog && (
				<ActivityDeleteDialog
					activity={activity}
					onDeleted={() => navigate(activitiesUrl(panelBase, activity?.season))}
					onCancel={() => setShowDeleteDialog(false)}
				/>
			)}
		</>
	);
}
