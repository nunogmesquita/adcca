import { ageAt, parseLocalDate } from "@/utils/dateUtils";

type Range = readonly [from: number, to: number];

/**
 * Standing long jump of European children and adolescents, percentiles 40 to 60 in cm, by age.
 * Ortega FB et al., 2023, "European fitness landscape for children and adolescents" (FitBack),
 * PMC9985767. The general population, not futsal players.
 */
const LONG_JUMP: Readonly<Record<number, { boys: Range; girls: Range }>> = {
	6: { boys: [99.6, 109.6], girls: [91.9, 101.6] },
	7: { boys: [109.5, 119.9], girls: [100.3, 110.6] },
	8: { boys: [119.1, 130.0], girls: [109.0, 119.5] },
	9: { boys: [127.8, 139.0], girls: [117.3, 128.1] },
	10: { boys: [135.3, 146.9], girls: [125.2, 136.4] },
	11: { boys: [143.5, 155.6], girls: [133.9, 145.8] },
	12: { boys: [153.4, 166.2], girls: [141.6, 154.1] },
	13: { boys: [166.5, 180.1], girls: [147.2, 160.3] },
	14: { boys: [179.6, 194.0], girls: [150.1, 163.5] },
	15: { boys: [189.6, 204.4], girls: [150.5, 163.9] },
	16: { boys: [195.9, 210.8], girls: [149.8, 163.1] },
	17: { boys: [200.4, 215.1], girls: [150.3, 163.3] },
	18: { boys: [203.7, 218.0], girls: [151.6, 164.6] },
};

export interface ExpectedRow {
	readonly age: number;
	readonly boys: string;
	readonly girls: string;
}

const range = ([from, to]: Range) => `${Math.round(from)} a ${Math.round(to)}`;

/** What to expect at the squad's ages; empty for the tests with no solid study behind them. */
export function expectedResults(
	code: string,
	birthDates: readonly string[],
	on: string,
): ExpectedRow[] {
	if (code !== "SALTO_HORIZONTAL") return [];
	const ages = new Set(birthDates.map((birth) => ageAt(birth, parseLocalDate(on))));
	return [...ages]
		.sort((a, b) => a - b)
		.flatMap((age) => {
			const known = LONG_JUMP[age];
			return known ? [{ age, boys: range(known.boys), girls: range(known.girls) }] : [];
		});
}
