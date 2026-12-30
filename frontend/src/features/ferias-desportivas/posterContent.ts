import type { FeriasDesportivasEdition, FeriasDesportivasType } from "@/api/feriasDesportivas";
import { t } from "@/i18n";
import { parseLocalDate } from "@/utils/dateUtils";

/** More days than this and the day-by-day programme would crowd the poster band. */
const MAX_PROGRAMME_DAYS = 5;

/** The open edition whose poster the public pages show: the next one to start. */
export function featuredEdition(
	editions: readonly FeriasDesportivasEdition[],
): FeriasDesportivasEdition | null {
	return (
		[...editions]
			.filter((e) => e.isOpen && e.posterUrl)
			.sort((a, b) => a.startDate.localeCompare(b.startDate))[0] ?? null
	);
}

/** "Férias de Natal", "Férias da Páscoa"… */
export function posterTitle(edition: Pick<FeriasDesportivasEdition, "type">): string {
	return t(`ferias.poster.titles.${edition.type as FeriasDesportivasType}`);
}

const DAY_MONTH = new Intl.DateTimeFormat("pt-PT", { day: "numeric", month: "long" });

/** "16 a 18 de dezembro", or "29 de junho a 3 de julho" across months. */
export function formatEditionRange(startDate: string, endDate: string): string {
	const start = parseLocalDate(startDate);
	const end = parseLocalDate(endDate);
	if (startDate === endDate) return DAY_MONTH.format(start);
	if (start.getMonth() === end.getMonth()) {
		return t("ferias.poster.rangeSameMonth", {
			from: String(start.getDate()),
			to: DAY_MONTH.format(end),
		});
	}
	return t("ferias.poster.range", { from: DAY_MONTH.format(start), to: DAY_MONTH.format(end) });
}

export interface ProgrammeDay {
	readonly date: string;
	/** "Quarta, 16" */
	readonly label: string;
	readonly programName: string;
}

/** The open days that have a programme, as "Quarta, 16"; none when there are too many to list. */
export function programmeDays(
	edition: Pick<FeriasDesportivasEdition, "dailyPrograms">,
): ProgrammeDay[] {
	const days = (edition.dailyPrograms ?? [])
		.filter((dp) => !dp.closed && dp.programName?.trim())
		.sort((a, b) => a.date.localeCompare(b.date))
		.map((dp) => {
			const date = parseLocalDate(dp.date);
			const weekday = date.toLocaleDateString("pt-PT", { weekday: "long" }).split("-")[0] ?? "";
			return {
				date: dp.date,
				label: `${weekday.charAt(0).toUpperCase()}${weekday.slice(1)}, ${date.getDate()}`,
				programName: dp.programName?.trim() ?? "",
			};
		});
	return days.length <= MAX_PROGRAMME_DAYS ? days : [];
}
