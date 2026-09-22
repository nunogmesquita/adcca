import { useCallback, useState } from "react";
import { type Coach, fetchCoaches, fetchLocations, fetchPrograms, fetchSports } from "@/api/admin";

export interface ScheduleEntry {
	weekday: string;
	startTime: string;
	endTime: string;
}

/** The editable form field values, without the reference-data lists. */
export interface ActivityFormValues {
	level: string;
	schedule: ScheduleEntry[];
	coachId: string;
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
	maxAthletes: string;
	waitlistEnabled: boolean;
}

interface UseActivityFormStateOptions {
	/** Initial schedule slots. Defaults to an empty list. */
	initialSchedule?: ScheduleEntry[];
	/** Initial program value. Defaults to an empty string. */
	initialProgram?: string;
}

/**
 * Owns the shared form + reference-data state used by both the create and
 * edit activity flows, so the two components don't duplicate ~19 useState
 * declarations each.
 */
export function useActivityFormState(options: UseActivityFormStateOptions = {}) {
	const { initialSchedule = [], initialProgram = "" } = options;

	// Form state
	const [sport, setSport] = useState("");
	const [level, setLevel] = useState("");
	const [schedule, setSchedule] = useState<ScheduleEntry[]>(initialSchedule);
	const [coachId, setCoachId] = useState("");
	const [price, setPrice] = useState("");
	const [location, setLocation] = useState("");
	const [program, setProgram] = useState(initialProgram);
	const [birthYears, setBirthYears] = useState("");
	const [selectedSchoolYears, setSelectedSchoolYears] = useState<Set<string>>(new Set());
	const [startDate, setStartDate] = useState("");
	const [note, setNote] = useState("");
	const [insuranceFee, setInsuranceFee] = useState("");
	const [annualEnrollmentFee, setAnnualEnrollmentFee] = useState("");
	const [whatsappGroupLink, setWhatsappGroupLink] = useState("");
	const [maxAthletes, setMaxAthletes] = useState("");
	const [waitlistEnabled, setWaitlistEnabled] = useState(false);

	// Reference data
	const [sports, setSports] = useState<string[]>([]);
	const [locations, setLocations] = useState<string[]>([]);
	const [programs, setPrograms] = useState<string[]>([]);
	const [coaches, setCoaches] = useState<Coach[]>([]);

	/** Load the sports, locations, programs and coaches lists. Failures are ignored. */
	const loadReferenceData = useCallback(() => {
		fetchSports()
			.then(setSports)
			.catch(() => {});
		fetchLocations()
			.then(setLocations)
			.catch(() => {});
		fetchPrograms()
			.then(setPrograms)
			.catch(() => {});
		fetchCoaches()
			.then(setCoaches)
			.catch(() => {});
	}, []);

	/** Replace all form field values at once (e.g. when loading an activity to edit). */
	const reset = useCallback((values: ActivityFormValues) => {
		setLevel(values.level);
		setSchedule(values.schedule);
		setCoachId(values.coachId);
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
	};
}
