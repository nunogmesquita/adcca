import { pt } from "@/i18n";

export const SCHOOL_YEARS = [
	{ key: "VERDES", label: pt.data.schoolYears.VERDES },
	{ key: "LARANJAS", label: pt.data.schoolYears.LARANJAS },
	{ key: "AMARELOS", label: pt.data.schoolYears.AMARELOS },
	{ key: "AZUIS", label: pt.data.schoolYears.AZUIS },
	{ key: "VERMELHOS", label: pt.data.schoolYears.VERMELHOS },
	{ key: "ANO_1", label: pt.data.schoolYears.ANO_1 },
	{ key: "ANO_2", label: pt.data.schoolYears.ANO_2 },
	{ key: "ANO_3", label: pt.data.schoolYears.ANO_3 },
	{ key: "ANO_4", label: pt.data.schoolYears.ANO_4 },
	{ key: "ANO_5", label: pt.data.schoolYears.ANO_5 },
	{ key: "ANO_6", label: pt.data.schoolYears.ANO_6 },
	{ key: "ANO_7", label: pt.data.schoolYears.ANO_7 },
	{ key: "ANO_8", label: pt.data.schoolYears.ANO_8 },
	{ key: "ANO_9", label: pt.data.schoolYears.ANO_9 },
	{ key: "ANO_10", label: pt.data.schoolYears.ANO_10 },
	{ key: "ANO_11", label: pt.data.schoolYears.ANO_11 },
	{ key: "ANO_12", label: pt.data.schoolYears.ANO_12 },
	{ key: "ANO_FAC_1", label: pt.data.schoolYears.ANO_FAC_1 },
] as const;

/** The school years as select options, in order. */
export const SCHOOL_YEAR_OPTIONS = SCHOOL_YEARS.map((sy) => ({ value: sy.key, label: sy.label }));

export const RELATIONS = [
	{ key: "PAI", label: pt.data.relations.PAI },
	{ key: "MAE", label: pt.data.relations.MAE },
	{ key: "TUTOR", label: pt.data.relations.TUTOR },
	{ key: "OUTRO", label: pt.data.relations.OUTRO },
] as const;

export const GENDERS = [
	{ key: "M", label: pt.data.genders.M },
	{ key: "F", label: pt.data.genders.F },
] as const;

export const WEEKDAYS = [
	{ key: "MONDAY", label: pt.data.weekdays.MONDAY, shortLabel: pt.data.weekdaysShort.MONDAY },
	{ key: "TUESDAY", label: pt.data.weekdays.TUESDAY, shortLabel: pt.data.weekdaysShort.TUESDAY },
	{
		key: "WEDNESDAY",
		label: pt.data.weekdays.WEDNESDAY,
		shortLabel: pt.data.weekdaysShort.WEDNESDAY,
	},
	{
		key: "THURSDAY",
		label: pt.data.weekdays.THURSDAY,
		shortLabel: pt.data.weekdaysShort.THURSDAY,
	},
	{ key: "FRIDAY", label: pt.data.weekdays.FRIDAY, shortLabel: pt.data.weekdaysShort.FRIDAY },
] as const;

// --- Label lookup helpers ---

export const weekdayLabel = (key: string) => WEEKDAYS.find((w) => w.key === key)?.label ?? key;
/** "Seg", for tables where the full name would crowd the times out. */
export const weekdayShortLabel = (key: string) =>
	WEEKDAYS.find((w) => w.key === key)?.shortLabel.slice(0, 3) ?? key;
export const schoolYearLabel = (key: string) =>
	SCHOOL_YEARS.find((s) => s.key === key)?.label ?? key;
