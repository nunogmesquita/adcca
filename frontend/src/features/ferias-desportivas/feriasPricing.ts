import type { FeriasDesportivasEdition } from "@/api/feriasDesportivas";
import { getISOWeekNumber, getWeekdaysInRange } from "@/utils/dateUtils";

/** The edition's weekdays grouped by ISO week, in date order. */
export function editionWeeks(
	edition: Pick<FeriasDesportivasEdition, "startDate" | "endDate">,
): string[][] {
	const weeks = new Map<number, string[]>();
	for (const day of getWeekdaysInRange(edition.startDate, edition.endDate)) {
		const week = getISOWeekNumber(day);
		const days = weeks.get(week) ?? [];
		days.push(day);
		weeks.set(week, days);
	}
	return [...weeks.values()];
}

export interface FeriasPricing {
	total: number;
	fullWeeks: number;
	individualDays: number;
	dayPrice: number;
	weekPrice: number;
}

/**
 * The price of [selectedDays], as the backend charges it (calculateDayBasedPricing): a week whose
 * five weekdays are all selected costs the week price, any other selected day the day price.
 * ADCCA athletes pay the athlete rates.
 */
export function feriasPricing(
	edition: FeriasDesportivasEdition,
	selectedDays: string[],
	isAdccaAthlete: boolean,
): FeriasPricing {
	const dayPrice =
		(isAdccaAthlete ? edition.pricePerDayAthlete : edition.pricePerDayNonAthlete) ?? 0;
	const weekPrice =
		(isAdccaAthlete ? edition.pricePerWeekAthlete : edition.pricePerWeekNonAthlete) ?? 0;
	const selected = new Set(selectedDays);

	let total = 0;
	let fullWeeks = 0;
	let individualDays = 0;
	for (const weekDays of editionWeeks(edition)) {
		const picked = weekDays.filter((d) => selected.has(d)).length;
		if (picked === 5 && weekDays.length === 5) {
			total += weekPrice;
			fullWeeks++;
		} else {
			total += picked * dayPrice;
			individualDays += picked;
		}
	}
	return { total, fullWeeks, individualDays, dayPrice, weekPrice };
}
