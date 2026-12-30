import type { UpdateFeriasEditionRequest } from "@/api/adminFeriasDesportivas";
import {
	FERIAS_TYPE_LABELS,
	type FeriasDesportivasEdition,
	type FeriasDesportivasType,
} from "@/api/feriasDesportivas";
import { t } from "@/i18n";
import { getWeekdaysInRange } from "@/utils/dateUtils";

/** An edition as its form holds it: the numbers as typed. */
export interface EditionValues {
	type: string;
	season: string;
	startDate: string;
	endDate: string;
	maxCapacity: string;
	waitlistEnabled: boolean;
	observations: string;
	pricePerDayAthlete: string;
	pricePerDayNonAthlete: string;
	pricePerWeekAthlete: string;
	pricePerWeekNonAthlete: string;
	pricePerEditionAthlete: string;
	pricePerEditionNonAthlete: string;
	/** Null while the edition does not offer the discount. */
	siblingDiscountPercent: string | null;
	educatorDiscountPercent: string | null;
	/** What is planned for each day, by date. */
	dailyPrograms: Record<string, string>;
	/** The days on which the club closes. */
	closedDays: string[];
}

export const EMPTY_EDITION: EditionValues = {
	type: "SUMMER",
	season: "",
	startDate: "",
	endDate: "",
	maxCapacity: "",
	waitlistEnabled: false,
	observations: "",
	pricePerDayAthlete: "",
	pricePerDayNonAthlete: "",
	pricePerWeekAthlete: "",
	pricePerWeekNonAthlete: "",
	pricePerEditionAthlete: "",
	pricePerEditionNonAthlete: "",
	siblingDiscountPercent: null,
	educatorDiscountPercent: null,
	dailyPrograms: {},
	closedDays: [],
};

export function editionToForm(edition: FeriasDesportivasEdition): EditionValues {
	const typed = (value: number | null) => value?.toString() ?? "";
	const days = edition.dailyPrograms ?? [];
	return {
		type: edition.type,
		season: edition.season,
		startDate: edition.startDate,
		endDate: edition.endDate,
		maxCapacity: typed(edition.maxCapacity),
		waitlistEnabled: edition.waitlistEnabled ?? false,
		observations: edition.observations ?? "",
		pricePerDayAthlete: typed(edition.pricePerDayAthlete),
		pricePerDayNonAthlete: typed(edition.pricePerDayNonAthlete),
		pricePerWeekAthlete: typed(edition.pricePerWeekAthlete),
		pricePerWeekNonAthlete: typed(edition.pricePerWeekNonAthlete),
		pricePerEditionAthlete: typed(edition.pricePerEditionAthlete),
		pricePerEditionNonAthlete: typed(edition.pricePerEditionNonAthlete),
		siblingDiscountPercent: edition.siblingDiscountPercent?.toString() ?? null,
		educatorDiscountPercent: edition.educatorDiscountPercent?.toString() ?? null,
		dailyPrograms: Object.fromEntries(days.map((day) => [day.date, day.programName ?? ""])),
		closedDays: days.filter((day) => day.closed).map((day) => day.date),
	};
}

/** What the API takes: a blank number is left out, and only the days within the dates are sent. */
export function toEditionRequest(values: EditionValues): UpdateFeriasEditionRequest {
	const number = (value: string | null) => (value ? Number(value) : undefined);
	return {
		name: t("admin.feriasDesportivas.editionForm.derivedName", {
			type: FERIAS_TYPE_LABELS[values.type as FeriasDesportivasType],
			season: values.season,
		}),
		startDate: values.startDate,
		endDate: values.endDate,
		season: values.season,
		observations: values.observations || undefined,
		maxCapacity: number(values.maxCapacity),
		waitlistEnabled: values.waitlistEnabled,
		pricePerDayAthlete: number(values.pricePerDayAthlete),
		pricePerDayNonAthlete: number(values.pricePerDayNonAthlete),
		pricePerWeekAthlete: number(values.pricePerWeekAthlete),
		pricePerWeekNonAthlete: number(values.pricePerWeekNonAthlete),
		pricePerEditionAthlete: number(values.pricePerEditionAthlete),
		pricePerEditionNonAthlete: number(values.pricePerEditionNonAthlete),
		siblingDiscountPercent: number(values.siblingDiscountPercent),
		educatorDiscountPercent: number(values.educatorDiscountPercent),
		dailyPrograms: getWeekdaysInRange(values.startDate, values.endDate).map((date) => ({
			date,
			programName: values.dailyPrograms[date]?.trim() || null,
			closed: values.closedDays.includes(date),
		})),
	};
}
