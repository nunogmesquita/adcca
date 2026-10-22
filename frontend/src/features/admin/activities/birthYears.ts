import { t } from "@/i18n";

export const MIN_BIRTH_YEAR = 2000;

export interface ParsedBirthYears {
	years: number[];
	error: string | null;
}

/** Parses "2009-2012, 2015" into the sorted list of years, or explains what is wrong. */
export function parseBirthYears(
	text: string,
	maxYear = new Date().getFullYear(),
): ParsedBirthYears {
	const years: number[] = [];
	const invalid = () => ({
		years: [],
		error: t("admin.activities.form.birthYearsInvalid", {
			min: String(MIN_BIRTH_YEAR),
			max: String(maxYear),
		}),
	});
	const parts = text
		.split(",")
		.map((p) => p.trim())
		.filter(Boolean);

	for (const part of parts) {
		const match = /^(\d{4})(?:\s*-\s*(\d{4}))?$/.exec(part);
		if (!match) return invalid();
		const from = Number(match[1]);
		const to = match[2] === undefined ? from : Number(match[2]);
		if (from < MIN_BIRTH_YEAR || to > maxYear) return invalid();
		if (from > to) {
			return { years: [], error: t("admin.activities.form.birthYearsReversed", { range: part }) };
		}
		for (let y = from; y <= to; y++) years.push(y);
	}

	const seen = new Set<number>();
	for (const y of years) {
		if (seen.has(y)) {
			return {
				years: [],
				error: t("admin.activities.form.birthYearsDuplicate", { year: String(y) }),
			};
		}
		seen.add(y);
	}
	return { years: years.toSorted((a, b) => a - b), error: null };
}

/** The inverse of parseBirthYears: consecutive years collapse into ranges. */
export function formatBirthYears(years: number[]): string {
	const sorted = [...new Set(years)].toSorted((a, b) => a - b);
	const parts: string[] = [];
	let i = 0;
	while (i < sorted.length) {
		let j = i;
		while (sorted[j + 1] === (sorted[j] as number) + 1) j++;
		const first = sorted[i] as number;
		const last = sorted[j] as number;
		parts.push(j - i >= 2 ? `${first}-${last}` : sorted.slice(i, j + 1).join(", "));
		i = j + 1;
	}
	return parts.join(", ");
}
