import { useCallback, useState } from "react";
import { fetchLocations, fetchPrograms, fetchSports } from "@/api/activities";
import { type Coach, fetchCoaches } from "@/api/coaches";
import { fetchKitGroups, type KitGroupResponse } from "@/api/equipment";
import { reportRequestFailure } from "@/components/ui/ErrorToast";
import type { ScheduleEntry } from "./scheduleEntries";

/** The editable form field values, without the reference-data lists. */
export interface ActivityFormValues {
	level: string;
	schedule: ScheduleEntry[];
	coachId: string;
	kitName: string;
	price: string;
	location: string;
	program: string;
	birthYears: string;
	selectedSchoolYears: Set<string>;
	startDate: string;
	note: string;
	insuranceFee: string;
	annualEnrollmentFee: string;
	whatsappGroupLink: string;
	googleCalendarLink: string;
	maxAthletes: string;
	waitlistEnabled: boolean;
}

export type ActivityPrefill = Partial<ActivityFormValues> & { sport?: string };

interface UseActivityFormStateOptions {
	/** Initial schedule slots. Defaults to an empty list. */
	initialSchedule?: ScheduleEntry[];
	/** Initial program value. Defaults to an empty string. */
	initialProgram?: string;
	/** Prefills the form, e.g. when duplicating an activity. Wins over the two options above. */
	initialValues?: ActivityPrefill;
}

/**
 * Owns the shared form + reference-data state used by both the create and
 * edit activity flows, so the two components don't duplicate ~19 useState
 * declarations each.
 */
export function useActivityFormState(options: UseActivityFormStateOptions = {}) {
	const { initialSchedule = [], initialProgram = "", initialValues = {} } = options;

	// Form state
	const [sport, setSport] = useState(initialValues.sport ?? "");
	const [level, setLevel] = useState(initialValues.level ?? "");
	const [schedule, setSchedule] = useState<ScheduleEntry[]>(
		initialValues.schedule ?? initialSchedule,
	);
	const [coachId, setCoachId] = useState(initialValues.coachId ?? "");
	const [kitName, setKitName] = useState(initialValues.kitName ?? "");
	const [price, setPrice] = useState(initialValues.price ?? "");
	const [location, setLocation] = useState(initialValues.location ?? "");
	const [program, setProgram] = useState(initialValues.program ?? initialProgram);
	const [birthYears, setBirthYears] = useState(initialValues.birthYears ?? "");
	const [selectedSchoolYears, setSelectedSchoolYears] = useState<Set<string>>(
		initialValues.selectedSchoolYears ?? new Set(),
	);
	const [startDate, setStartDate] = useState(initialValues.startDate ?? "");
	const [note, setNote] = useState(initialValues.note ?? "");
	const [insuranceFee, setInsuranceFee] = useState(initialValues.insuranceFee ?? "");
	const [annualEnrollmentFee, setAnnualEnrollmentFee] = useState(
		initialValues.annualEnrollmentFee ?? "",
	);
	const [whatsappGroupLink, setWhatsappGroupLink] = useState(initialValues.whatsappGroupLink ?? "");
	const [googleCalendarLink, setGoogleCalendarLink] = useState(
		initialValues.googleCalendarLink ?? "",
	);
	const [maxAthletes, setMaxAthletes] = useState(initialValues.maxAthletes ?? "");
	const [waitlistEnabled, setWaitlistEnabled] = useState(initialValues.waitlistEnabled ?? false);

	// Reference data
	const [sports, setSports] = useState<string[]>([]);
	const [locations, setLocations] = useState<string[]>([]);
	const [programs, setPrograms] = useState<string[]>([]);
	const [coaches, setCoaches] = useState<Coach[]>([]);
	const [kits, setKits] = useState<KitGroupResponse[]>([]);

	/** Load the sports, locations, programs, coaches and kits lists; a failure shows the global error toast. */
	const loadReferenceData = useCallback(() => {
		fetchSports().then(setSports).catch(reportRequestFailure);
		fetchLocations().then(setLocations).catch(reportRequestFailure);
		fetchPrograms().then(setPrograms).catch(reportRequestFailure);
		fetchCoaches().then(setCoaches).catch(reportRequestFailure);
		fetchKitGroups().then(setKits).catch(reportRequestFailure);
	}, []);

	/** Replace all form field values at once (e.g. when loading an activity to edit). */
	const reset = useCallback((values: ActivityFormValues) => {
		setLevel(values.level);
		setSchedule(values.schedule);
		setCoachId(values.coachId);
		setKitName(values.kitName);
		setPrice(values.price);
		setLocation(values.location);
		setProgram(values.program);
		setBirthYears(values.birthYears);
		setSelectedSchoolYears(values.selectedSchoolYears);
		setStartDate(values.startDate);
		setNote(values.note);
		setInsuranceFee(values.insuranceFee);
		setAnnualEnrollmentFee(values.annualEnrollmentFee);
		setWhatsappGroupLink(values.whatsappGroupLink);
		setGoogleCalendarLink(values.googleCalendarLink);
		setMaxAthletes(values.maxAthletes);
		setWaitlistEnabled(values.waitlistEnabled);
	}, []);

	return {
		reset,
		loadReferenceData,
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
		setLocations,
		programs,
		setPrograms,
		coaches,
		setCoaches,
		kits,
	};
}
