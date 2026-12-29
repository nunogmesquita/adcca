import type React from "react";
import { useEffect, useState } from "react";
import { createActivity } from "@/api/activities";
import { AdminEntityForm } from "@/features/admin/shared/AdminEntityForm";
import { t } from "@/i18n";
import { errorMessage } from "@/utils/errorMessage";
import { parseBirthYears } from "./birthYears";
import { ActivityFormFields } from "./components/ActivityFormFields";
import { ScheduleOverlapDialog } from "./components/ScheduleOverlapDialog";
import {
	findOverlappingSlots,
	hasSlots,
	hasValidTimes,
	newScheduleEntry,
	type SlotOverlap,
	toScheduleRequest,
} from "./scheduleEntries";
import { type ActivityPrefill, useActivityFormState } from "./useActivityFormState";

interface CreateActivityFormProps {
	season: string;
	/** Starting values, e.g. the activity being duplicated. */
	prefill?: ActivityPrefill;
	onSave: () => void;
	onCancel: () => void;
}

export function CreateActivityForm({
	season,
	prefill,
	onSave,
	onCancel,
}: Readonly<CreateActivityFormProps>) {
	const [loading, setLoading] = useState(false);
	const [pendingOverlaps, setPendingOverlaps] = useState<SlotOverlap[] | null>(null);
	const [error, setError] = useState<string | null>(null);

	const {
		sport,
		setSport,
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
		loadReferenceData,
	} = useActivityFormState({
		initialProgram: "Regular",
		initialSchedule: [
			newScheduleEntry({ weekday: "MONDAY", startTime: "17:00", endTime: "18:00" }),
		],
		initialValues: prefill,
	});

	useEffect(() => {
		loadReferenceData();
	}, [loadReferenceData]);

	function handleSubmit(e: React.SyntheticEvent<HTMLFormElement, SubmitEvent>) {
		e.preventDefault();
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
		void save(parsedBirthYears.years);
	}

	async function save(years: number[]) {
		setPendingOverlaps(null);
		setLoading(true);
		setError(null);
		try {
			await createActivity({
				season,
				sport,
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
			onSave();
		} catch (err) {
			setError(
				errorMessage(err, t("common.errorGeneric", { action: t("common.errorActions.create") })),
			);
		} finally {
			setLoading(false);
		}
	}

	return (
		<>
			<AdminEntityForm
				title={t("admin.activities.createTitle")}
				subtitle={t("admin.activities.season", { season })}
				backLabel={t("admin.activities.backToActivities")}
				onBack={onCancel}
				onSubmit={handleSubmit}
				submitLabel={t("admin.activities.submitLabel")}
				loading={loading}
				error={error}
			>
				<ActivityFormFields
					isEdit={false}
					sport={sport}
					setSport={setSport}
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
			</AdminEntityForm>
			<ScheduleOverlapDialog
				overlaps={pendingOverlaps}
				onConfirm={() => void save(parseBirthYears(birthYears).years)}
				onCancel={() => setPendingOverlaps(null)}
			/>
		</>
	);
}
