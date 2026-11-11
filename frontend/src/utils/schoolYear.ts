import { SCHOOL_YEARS } from "../data/constants";

const SCHOOL_YEAR_DISPLAY: Record<string, string> = Object.fromEntries(
	SCHOOL_YEARS.map((sy) => [sy.key, sy.label]),
);

export function formatSchoolYear(key: string | null | undefined): string {
	if (!key) return "";
	return SCHOOL_YEAR_DISPLAY[key] ?? key;
}
