import type React from "react";
import { useEffect, useState } from "react";
import {
	type AdminActivity,
	type Coach,
	createActivity,
	deleteActivity,
	fetchCoaches,
	fetchLocations,
	fetchPrograms,
	fetchSports,
	updateActivity,
} from "@/api/admin";
import { Button } from "@/components/ui";
import { t } from "@/i18n";
import { ActivityDeleteDialog } from "./ActivityDeleteDialog";
import { ActivityFormFields } from "./components/ActivityFormFields";
import { ActivityReadView } from "./components/ActivityReadView";

interface ActivityFormProps {
	season: string;
	activity: AdminActivity | null;
	startEditing?: boolean;
	onSave: () => void;
	onCancel: () => void;
	onDelete?: () => void;
}

interface ScheduleEntry {
	weekday: string;
	startTime: string;
	endTime: string;
}

export function ActivityForm({
	season,
	activity,
	startEditing,
	onSave,
	onCancel,
	onDelete,
}: Readonly<ActivityFormProps>) {
	const isEdit = !!activity;
	const [editing, setEditing] = useState(!isEdit || !!startEditing);
	const [showDeleteDialog, setShowDeleteDialog] = useState(false);
	const [deleteWarning, setDeleteWarning] = useState<string | null>(null);
	const [loading, setLoading] = useState(false);
	const [error, setError] = useState<string | null>(null);

	// Reference data
	const [sports, setSports] = useState<string[]>([]);
	const [locations, setLocations] = useState<string[]>([]);
	const [programs, setPrograms] = useState<string[]>([]);
	const [coaches, setCoaches] = useState<Coach[]>([]);

	// Form state
	const [sport, setSport] = useState(activity?.sport || "");
	const [level, setLevel] = useState(activity?.level || "");
	const [schedule, setSchedule] = useState<ScheduleEntry[]>(
		activity?.schedule.map((s) => ({
			weekday: s.weekday,
			startTime: s.startTime,
			endTime: s.endTime,
		})) || [{ weekday: "MONDAY", startTime: "17:00", endTime: "18:00" }],
	);
	const [coachId, setCoachId] = useState("");
	const [price, setPrice] = useState(String(activity?.price || ""));
	const [location, setLocation] = useState(activity?.location || "");
	const [program, setProgram] = useState(activity?.program || "Regular");
	const [birthYears, setBirthYears] = useState(activity?.birthYears.join(", ") || "");
	const [selectedSchoolYears, setSelectedSchoolYears] = useState<Set<string>>(
		new Set(activity?.schoolYears || []),
	);
	const [startDate, setStartDate] = useState(activity?.startDate || "");
	const [note, setNote] = useState(activity?.note || "");
	const [insuranceFee, setInsuranceFee] = useState(
		activity?.insuranceFee != null ? String(activity.insuranceFee) : "",
	);
	const [annualEnrollmentFee, setAnnualEnrollmentFee] = useState(
		activity?.annualEnrollmentFee != null ? String(activity.annualEnrollmentFee) : "",
	);

	useEffect(() => {
		fetchSports()
			.then(setSports)
			.catch(() => {});
		fetchLocations()
			.then(setLocations)
			.catch(() => {});
		fetchPrograms()
			.then(setPrograms)
			.catch(() => {});
		fetchCoaches().then(setCoaches);
	}, []);

	function handleCancelEdit() {
		if (startEditing) {
			onCancel();
			return;
		}
		if (activity) {
			setSport(activity.sport);
			setSchedule(
				activity.schedule.map((s) => ({
					weekday: s.weekday,
					startTime: s.startTime,
					endTime: s.endTime,
				})),
			);
			setPrice(String(activity.price));
			setLocation(activity.location);
			setProgram(activity.program);
			setBirthYears(activity.birthYears.join(", "));
			setSelectedSchoolYears(new Set(activity.schoolYears));
			setStartDate(activity.startDate || "");
			setNote(activity.note || "");
			setInsuranceFee(activity.insuranceFee != null ? String(activity.insuranceFee) : "");
			setAnnualEnrollmentFee(
				activity.annualEnrollmentFee != null ? String(activity.annualEnrollmentFee) : "",
			);
		}
		setEditing(false);
		setError(null);
	}

	async function handleDelete() {
		if (!activity) return;
		const result = await deleteActivity(activity.id);
		if (result.deleted) onDelete?.();
		else setDeleteWarning(result.message);
	}

	async function handleForceDelete() {
		if (!activity) return;
		await deleteActivity(activity.id, true);
		onDelete?.();
	}

	async function handleSubmit(e: React.SyntheticEvent<HTMLFormElement, SubmitEvent>) {
		e.preventDefault();
		setLoading(true);
		setError(null);
		const parsedBirthYears = birthYears
			.split(",")
			.map((y) => Number.parseInt(y.trim(), 10))
			.filter((y) => !Number.isNaN(y));
		const payload = {
			level,
			schedule,
			coachId: coachId || undefined,
			price: Number.parseFloat(price),
			location,
			program,
			birthYears: parsedBirthYears,
			schoolYears: [...selectedSchoolYears],
			startDate: startDate || undefined,
			note: note || undefined,
			insuranceFee: insuranceFee ? Number.parseFloat(insuranceFee) : undefined,
			annualEnrollmentFee: annualEnrollmentFee ? Number.parseFloat(annualEnrollmentFee) : undefined,
		};
		try {
			if (isEdit) await updateActivity(activity.id, payload);
			else await createActivity({ season, sport, ...payload });
			onSave();
		} catch (err) {
			setError(
				err instanceof Error
					? err.message
					: t("common.errorGeneric", { action: "guardar atividade" }),
			);
		} finally {
			setLoading(false);
		}
	}

	return (
		<div className="max-w-4xl">
			{/* Header */}
			<div className="flex items-center justify-between mb-6">
				<Button variant="ghost" onClick={isEdit && editing ? handleCancelEdit : onCancel}>
					← {isEdit && editing ? t("common.cancelEdit") : t("admin.activities.backToActivities")}
				</Button>
				{isEdit && !editing && (
					<div className="flex gap-2">
						<Button onClick={() => setEditing(true)}>{t("common.edit")}</Button>
						<Button variant="danger" onClick={() => setShowDeleteDialog(true)}>
							{t("common.delete")}
						</Button>
					</div>
				)}
				{isEdit && editing && (
					<Button
						type="submit"
						form="activity-form"
						loading={loading}
						loadingText={t("common.saving")}
					>
						{t("common.save")}
					</Button>
				)}
			</div>

			{isEdit && activity && (
				<div className="mb-8">
					<h1 className="text-2xl font-semibold text-gray-800">
						{activity.sport} — {activity.level}
					</h1>
					<p className="text-sm text-text-light mt-1">{t("admin.activities.season", { season })}</p>
				</div>
			)}
			{!isEdit && (
				<div className="mb-6">
					<h1 className="font-heading text-2xl font-semibold text-gray-800">
						{t("admin.activities.createTitle")}
					</h1>
					<p className="mt-1 text-sm text-text-light">{t("admin.activities.season", { season })}</p>
				</div>
			)}

			{error && (
				<div className="mb-4 rounded-lg border border-red-300 bg-red-50 p-3 text-xs text-red-700">
					{error}
				</div>
			)}

			{/* Read-only view */}
			{isEdit && !editing && activity && <ActivityReadView activity={activity} />}

			{/* Edit form */}
			<form id="activity-form" onSubmit={handleSubmit} className={!editing ? "hidden" : ""}>
				<ActivityFormFields
					isEdit={isEdit}
					sport={sport}
					setSport={setSport}
					level={level}
					setLevel={setLevel}
					schedule={schedule}
					setSchedule={setSchedule}
					coachId={coachId}
					setCoachId={setCoachId}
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
					sports={sports}
					setSports={setSports}
					locations={locations}
					programs={programs}
					coaches={coaches}
					setCoaches={setCoaches}
				/>
				{!isEdit && (
					<div className="flex gap-3 pt-4">
						<Button type="submit" loading={loading} loadingText={t("common.saving")}>
							{t("admin.activities.createLabel")}
						</Button>
						<Button variant="outline" onClick={onCancel} disabled={loading}>
							{t("common.cancel")}
						</Button>
					</div>
				)}
			</form>

			{showDeleteDialog && activity && (
				<ActivityDeleteDialog
					activity={activity}
					warning={deleteWarning}
					onConfirm={handleDelete}
					onForceConfirm={handleForceDelete}
					onCancel={() => {
						setShowDeleteDialog(false);
						setDeleteWarning(null);
					}}
				/>
			)}
		</div>
	);
}
