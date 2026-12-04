import type { FeriasDesportivasEdition } from "@/api/feriasDesportivas";
import { getISOWeekNumber, getWeekdaysInRange } from "@/utils/dateUtils";

type EditionDays = Pick<FeriasDesportivasEdition, "startDate" | "endDate"> &
	Partial<Pick<FeriasDesportivasEdition, "holidays" | "dailyPrograms">>;

/** The ISO week of a day, told apart across years (the last days of December can be week 1). */
function weekKey(day: string): string {
	const week = getISOWeekNumber(day);
	const month = Number(day.slice(5, 7));
	const year = Number(day.slice(0, 4));
	const weekYear =
		month === 12 && week === 1 ? year + 1 : month === 1 && week >= 52 ? year - 1 : year;
	return `${weekYear}-${week}`;
}

/** The edition's weekdays grouped by ISO week, in date order (holidays and closed days included). */
export function editionWeeks(edition: EditionDays): string[][] {
	const weeks = new Map<string, string[]>();
	for (const day of getWeekdaysInRange(edition.startDate, edition.endDate)) {
		const key = weekKey(day);
		weeks.set(key, [...(weeks.get(key) ?? []), day]);
	}
	return [...weeks.values()];
}

/** Why a weekday of the edition can't be booked: a holiday's name, "closed", or null when open. */
export function shutReason(
	edition: EditionDays,
	day: string,
): { holiday: string } | "closed" | null {
	const holiday = edition.holidays?.find((h) => h.date === day);
	if (holiday) return { holiday: holiday.name };
	if (edition.dailyPrograms?.some((p) => p.date === day && p.closed)) return "closed";
	return null;
}

/** The days that can be booked: weekdays that are neither holidays nor closed, as the backend counts them. */
export function openDays(edition: EditionDays): string[] {
	return getWeekdaysInRange(edition.startDate, edition.endDate).filter(
		(day) => shutReason(edition, day) === null,
	);
}

/**
 * Places left on [day] (capacity is per day), or null when the edition has no limit. The booking's
 * own days ([ownDays]) are not counted, so changing a booking never competes with itself.
 */
export function placesLeft(
	edition: Pick<FeriasDesportivasEdition, "maxCapacity" | "days">,
	day: string,
	ownDays: string[] = [],
): number | null {
	if (edition.maxCapacity == null) return null;
	const taken = (edition.days ?? []).find((d) => d.date === day)?.taken ?? 0;
	const mine = ownDays.includes(day) ? 1 : 0;
	return Math.max(0, edition.maxCapacity - (taken - mine));
}

export interface FeriasPricing {
	total: number;
	fullWeeks: number;
	individualDays: number;
	dayPrice: number;
	/** True when every open day was booked and the edition's fixed price was the cheaper. */
	fullEdition: boolean;
	/** Null when the edition has no week price: a full week is just its days added up. */
	weekPrice: number | null;
	/** The sibling discount taken off (0 without one); [total] is after it. */
	discount: number;
}

/** Euros to whole cents, so the sums below are exact as the backend's BigDecimal ones are. */
const cents = (euros: number): number => Math.round(euros * 100);

/** [grossCents] less [percent]%, rounded half up to the cent as the backend does. */
function lessPercent(grossCents: number, percent: number | null): number {
	if (!percent) return grossCents;
	const scaled = grossCents * Math.round((100 - percent) * 100);
	return Math.floor((scaled + 5000) / 10000);
}

/** The rates a booking is priced at, in euros; week and edition prices are optional. */
export interface FeriasRates {
	day: number;
	week: number | null;
	edition: number | null;
}

/**
 * The price of [selectedDays] out of the edition's [openDays], as the backend charges it
 * (FeriasPricing): a week whose open days are all booked costs the week price and every open day of
 * the edition the edition price, each only when cheaper than the days added up.
 */
export function priceDays(
	openDays: string[],
	selectedDays: string[],
	rates: FeriasRates,
	discountPercent: number | null = null,
): FeriasPricing {
	const dayPrice = cents(rates.day);
	const weekPrice = rates.week === null ? null : cents(rates.week);
	const editionPrice = rates.edition === null ? null : cents(rates.edition);
	const selected = new Set(selectedDays);

	const openByWeek = new Map<string, string[]>();
	for (const day of openDays)
		openByWeek.set(weekKey(day), [...(openByWeek.get(weekKey(day)) ?? []), day]);
	const bookedByWeek = new Map<string, number>();
	for (const day of selected)
		bookedByWeek.set(weekKey(day), (bookedByWeek.get(weekKey(day)) ?? 0) + 1);

	let total = 0;
	let fullWeeks = 0;
	let individualDays = 0;
	for (const [week, booked] of bookedByWeek) {
		const weekOpen = openByWeek.get(week) ?? [];
		const byDay = booked * dayPrice;
		const isFull =
			weekOpen.length > 0 && weekOpen.every((d) => selected.has(d)) && booked === weekOpen.length;
		if (weekPrice !== null && isFull && weekPrice < byDay) {
			total += weekPrice;
			fullWeeks++;
		} else {
			total += byDay;
			individualDays += booked;
		}
	}

	const everyDay =
		openDays.length > 0 &&
		openDays.length === selected.size &&
		openDays.every((d) => selected.has(d));
	const full = editionPrice !== null && everyDay && editionPrice < total;
	const gross = full ? (editionPrice as number) : total;
	const net = lessPercent(gross, discountPercent);
	return {
		total: net / 100,
		fullWeeks: full ? 0 : fullWeeks,
		individualDays: full ? 0 : individualDays,
		dayPrice: rates.day,
		weekPrice: rates.week,
		fullEdition: full,
		discount: (gross - net) / 100,
	};
}

/** The price of [selectedDays] in [edition]: [priceDays] at the athlete or the other rates. */
export function feriasPricing(
	edition: FeriasDesportivasEdition,
	selectedDays: string[],
	isAdccaAthlete: boolean,
	/** The sibling discount the booking gets, if any. */
	discountPercent: number | null = null,
): FeriasPricing {
	const rates: FeriasRates = {
		day: (isAdccaAthlete ? edition.pricePerDayAthlete : edition.pricePerDayNonAthlete) ?? 0,
		week: (isAdccaAthlete ? edition.pricePerWeekAthlete : edition.pricePerWeekNonAthlete) ?? null,
		edition:
			(isAdccaAthlete ? edition.pricePerEditionAthlete : edition.pricePerEditionNonAthlete) ?? null,
	};
	return priceDays(openDays(edition), selectedDays, rates, discountPercent);
}
