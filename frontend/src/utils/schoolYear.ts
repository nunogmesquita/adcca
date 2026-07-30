import { SCHOOL_YEARS } from "../data/constants";

const SCHOOL_YEAR_DISPLAY: Record<string, string> = Object.fromEntries(
	SCHOOL_YEARS.map((sy) => [sy.key, sy.label]),
);

export function formatSchoolYear(key: string | null | undefined): string {
	if (!key) return "";
	return SCHOOL_YEAR_DISPLAY[key] ?? key;
}

// Converts ISO date strings (YYYY-MM-DD or YYYY-MM-DDTHH:mm:ss...) to DD/MM/YYYY
export function formatDate(value: string | null | undefined): string {
	if (!value) return "";
	const d = value.slice(0, 10).split("-");
	if (d.length !== 3) return value;
	return `${d[2]}/${d[1]}/${d[0]}`;
}

// Converts ISO datetime strings to DD/MM/YYYY HH:mm
export function formatDateTime(value: string | null | undefined): string {
	if (!value) return "";
	const date = formatDate(value);
	const time = value.length >= 16 ? value.slice(11, 16) : "";
	return time ? `${date} ${time}` : date;
}
