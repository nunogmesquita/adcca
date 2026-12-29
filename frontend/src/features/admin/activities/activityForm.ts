import type { AdminActivity, CreateActivityRequest } from "@/api/activities";
import { t } from "@/i18n";
import { formatBirthYears, parseBirthYears } from "./birthYears";
import {
	hasSlots,
	hasValidTimes,
	newScheduleEntry,
	type ScheduleEntry,
	toScheduleRequest,
} from "./scheduleEntries";

/** An activity as its form holds it: the numbers as typed, the years as "2009-2012, 2015". */
export interface ActivityFormValues {
	sport: string;
	level: string;
	schedule: ScheduleEntry[];
	coachId: string;
	kitName: string;
	price: string;
	location: string;
	program: string;
	birthYears: string;
	schoolYears: string[];
	startDate: string;
	note: string;
	insuranceFee: string;
	annualEnrollmentFee: string;
	whatsappGroupLink: string;
	googleCalendarLink: string;
	maxAthletes: string;
	waitlistEnabled: boolean;
}

export const EMPTY_ACTIVITY: ActivityFormValues = {
	sport: "",
	level: "",
	schedule: [],
	coachId: "",
	kitName: "",
	price: "",
	location: "",
	program: "",
	birthYears: "",
	schoolYears: [],
	startDate: "",
	note: "",
	insuranceFee: "",
	annualEnrollmentFee: "",
	whatsappGroupLink: "",
	googleCalendarLink: "",
	maxAthletes: "",
	waitlistEnabled: false,
};

export function activityToForm(activity: AdminActivity): ActivityFormValues {
	return {
		sport: activity.sport,
		level: activity.level,
		schedule: activity.schedule.map(newScheduleEntry),
		coachId: activity.coachId ?? "",
		kitName: activity.kitName ?? "",
		price: String(activity.price),
		location: activity.location,
		program: activity.program,
		birthYears: formatBirthYears(activity.birthYears),
		schoolYears: activity.schoolYears,
		startDate: activity.startDate ?? "",
		note: activity.note ?? "",
		insuranceFee: String(activity.insuranceFee ?? ""),
		annualEnrollmentFee: String(activity.annualEnrollmentFee ?? ""),
		whatsappGroupLink: activity.whatsappGroupLink ?? "",
		googleCalendarLink: activity.googleCalendarLink ?? "",
		maxAthletes: String(activity.maxAthletes ?? ""),
		waitlistEnabled: activity.waitlistEnabled,
	};
}

/** The same for two forms that hold the same, whatever order the school years were picked in. */
export function activityFormKey(values: ActivityFormValues): string {
	return JSON.stringify({
		...values,
		schedule: toScheduleRequest(values.schedule),
		schoolYears: values.schoolYears.toSorted(),
	});
}

/** Why the form can't be saved yet; null when it can. */
export function activityFormError({ birthYears, schedule }: ActivityFormValues): string | null {
	const { error } = parseBirthYears(birthYears);
	if (error) return error;
	if (!hasSlots(schedule)) return t("admin.activities.form.scheduleRequired");
	return hasValidTimes(schedule) ? null : t("admin.activities.form.scheduleInvalid");
}

/** What creating and updating an activity both send. */
export function toActivityRequest(
	values: ActivityFormValues,
): Omit<CreateActivityRequest, "season" | "sport"> {
	return {
		level: values.level,
		schedule: toScheduleRequest(values.schedule),
		coachId: values.coachId || undefined,
		kitName: values.kitName || undefined,
		price: Number.parseFloat(values.price),
		location: values.location,
		program: values.program,
		birthYears: parseBirthYears(values.birthYears).years,
		schoolYears: values.schoolYears,
		startDate: values.startDate || undefined,
		note: values.note || undefined,
		insuranceFee: values.insuranceFee ? Number.parseFloat(values.insuranceFee) : undefined,
		annualEnrollmentFee: values.annualEnrollmentFee
			? Number.parseFloat(values.annualEnrollmentFee)
			: undefined,
		whatsappGroupLink: values.whatsappGroupLink.trim() || undefined,
		googleCalendarLink: values.googleCalendarLink.trim() || undefined,
		maxAthletes: values.maxAthletes ? Number.parseInt(values.maxAthletes, 10) : undefined,
		waitlistEnabled: values.waitlistEnabled,
	};
}
