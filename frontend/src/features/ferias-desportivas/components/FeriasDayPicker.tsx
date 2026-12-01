import { useMemo } from "react";
import type { FeriasDesportivasEdition } from "@/api/feriasDesportivas";
import { t } from "@/i18n";
import { formatDayLabel, parseLocalDate } from "@/utils/dateUtils";
import { money } from "@/utils/money";
import { editionWeeks, feriasPricing, placesLeft, shutReason } from "../feriasPricing";

interface FeriasDayPickerProps {
	edition: FeriasDesportivasEdition;
	isAdccaAthlete: boolean;
	selectedDays: string[];
	setSelectedDays: (days: string[]) => void;
	/** Days of the booking being changed: its own places don't count against it. */
	ownDays?: string[];
	/** The first day that can still be booked ("YYYY-MM-DD"): the public form books from tomorrow. */
	bookableFrom?: string;
	/** Show the running price; off where the price comes from elsewhere (an admin change). */
	showPricing?: boolean;
}

const NO_DAYS: string[] = [];

interface WeekGroup {
	weekLabel: string;
	days: {
		date: string;
		programName: string | null;
		dayLabel: string;
		/** Why the day can't be booked (holiday, closed, full with no waiting list), else null. */
		shut: string | null;
		/** Places left, or that it is full and the child would wait. */
		availability: string | null;
	}[];
}

function formatWeekLabel(days: string[]): string {
	if (days.length === 0) return "";
	const first = parseLocalDate(days[0] as string);
	const last = parseLocalDate(days.at(-1) as string);
	const month = (date: Date) => date.toLocaleDateString("pt-PT", { month: "short" });
	// A week across two months names both: "30 jun.–3 jul.", not "30–3 jun.".
	const range =
		first.getMonth() === last.getMonth()
			? `${first.getDate()}–${last.getDate()} ${month(first)}`
			: `${first.getDate()} ${month(first)}–${last.getDate()} ${month(last)}`;
	return `${t("ferias.stepDaySelect.weekPrefix")} ${range}`;
}

/**
 * Pick the days of a Férias edition, week by week, with the running price. Used by the parents'
 * enrollment step and by the admin's create-enrollment form.
 */
export function FeriasDayPicker({
	edition,
	isAdccaAthlete,
	selectedDays,
	setSelectedDays,
	ownDays = NO_DAYS,
	bookableFrom,
	showPricing = true,
}: Readonly<FeriasDayPickerProps>) {
	const weekGroups: WeekGroup[] = useMemo(() => {
		const programs = new Map((edition.dailyPrograms ?? []).map((dp) => [dp.date, dp.programName]));
		return editionWeeks(edition).map((days) => ({
			weekLabel: formatWeekLabel(days),
			days: days.map((date) => {
				const reason = shutReason(edition, date);
				const left = placesLeft(edition, date, ownDays);
				let shut: string | null = null;
				let availability: string | null = null;
				if (bookableFrom && date < bookableFrom) shut = t("ferias.stepDaySelect.past");
				else if (reason === "closed") shut = t("ferias.stepDaySelect.closed");
				else if (reason) shut = t("ferias.stepDaySelect.holiday", { name: reason.holiday });
				else if (left === 0 && !edition.waitlistEnabled) shut = t("ferias.stepDaySelect.full");
				else if (left === 0) availability = t("ferias.stepDaySelect.fullWaitlist");
				else if (left !== null)
					availability = t("ferias.stepDaySelect.placesLeft", { count: String(left) });
				return {
					date,
					programName: programs.get(date) ?? null,
					dayLabel: formatDayLabel(date),
					shut,
					availability,
				};
			}),
		}));
	}, [edition, ownDays, bookableFrom]);

	const pricing = useMemo(
		() => (selectedDays.length > 0 ? feriasPricing(edition, selectedDays, isAdccaAthlete) : null),
		[edition, selectedDays, isAdccaAthlete],
	);

	function toggleDay(date: string) {
		setSelectedDays(
			selectedDays.includes(date)
				? selectedDays.filter((d) => d !== date)
				: [...selectedDays, date].sort((a, b) => a.localeCompare(b)),
		);
	}

	function toggleWeek(weekDays: string[]) {
		const allSelected = weekDays.every((d) => selectedDays.includes(d));
		if (allSelected) {
			setSelectedDays(selectedDays.filter((d) => !weekDays.includes(d)));
		} else {
			const merged = new Set([...selectedDays, ...weekDays]);
			setSelectedDays([...merged].sort((a, b) => a.localeCompare(b)));
		}
	}

	const allDates = useMemo(
		() => weekGroups.flatMap((g) => g.days.filter((d) => d.shut === null).map((d) => d.date)),
		[weekGroups],
	);
	const allSelected = allDates.length > 0 && allDates.every((d) => selectedDays.includes(d));

	function toggleAll() {
		setSelectedDays(allSelected ? [] : allDates);
	}

	if (weekGroups.length === 0) return null;

	return (
		<div className="mt-4 space-y-4 border border-outline bg-surface p-4">
			<h3 className="text-sm font-semibold text-on-surface-variant">
				{t("ferias.stepDaySelect.selectDays")}
			</h3>
			<p className="text-xs text-text-muted">{t("ferias.stepDaySelect.selectDaysHint")}</p>

			<label className="flex cursor-pointer items-center gap-3 rounded px-3 py-1.5 hover:bg-surface-dim">
				<input
					type="checkbox"
					checked={allSelected}
					onChange={toggleAll}
					className="h-4 w-4 shrink-0 rounded border-gray-300 text-primary focus:ring-primary"
				/>
				<span className="text-sm font-medium text-on-surface">
					{t("ferias.stepDaySelect.selectAll")}
				</span>
			</label>

			{weekGroups.map((group) => {
				const weekDates = group.days.filter((d) => d.shut === null).map((d) => d.date);
				const allWeekSelected =
					weekDates.length > 0 && weekDates.every((d) => selectedDays.includes(d));
				const isFullWeekPossible = weekDates.length > 0;

				return (
					<div key={group.weekLabel} className="space-y-1">
						{/* Week header with select-all */}
						<div className="flex items-center gap-2 rounded bg-surface-dim px-3 py-2">
							{isFullWeekPossible && (
								<input
									type="checkbox"
									aria-label={t("ferias.stepDaySelect.selectWeek", { week: group.weekLabel })}
									checked={allWeekSelected}
									onChange={() => toggleWeek(weekDates)}
									className="h-4 w-4 rounded border-gray-300 text-primary focus:ring-primary"
								/>
							)}
							<span className="text-sm font-medium text-on-surface-variant">{group.weekLabel}</span>
							{isFullWeekPossible &&
								allWeekSelected &&
								(pricing?.fullWeeks ?? 0) > 0 &&
								pricing?.weekPrice != null && (
									<span className="ml-auto text-xs font-medium text-status-success-text">
										{t("ferias.stepDaySelect.weekPriceLabel", {
											price: money(pricing.weekPrice),
										})}
									</span>
								)}
						</div>

						{/* Individual days */}
						{group.days.map((day) => (
							<label
								key={day.date}
								className={`flex items-center gap-3 rounded px-3 py-1.5 ${
									day.shut === null
										? "cursor-pointer hover:bg-surface-dim"
										: "cursor-not-allowed opacity-60"
								}`}
							>
								<input
									type="checkbox"
									checked={selectedDays.includes(day.date)}
									disabled={day.shut !== null}
									onChange={() => toggleDay(day.date)}
									className="h-4 w-4 shrink-0 rounded border-gray-300 text-primary focus:ring-primary"
								/>
								<span className="w-36 shrink-0 text-sm text-on-surface">{day.dayLabel}</span>
								<span className="min-w-0 flex-1 text-xs text-text-muted">
									{day.shut ?? day.programName ?? t("ferias.stepDaySelect.tbd")}
								</span>
								{day.availability && (
									<span className="shrink-0 text-xs text-secondary-ink">{day.availability}</span>
								)}
							</label>
						))}
					</div>
				);
			})}

			{/* Pricing summary */}
			{showPricing && pricing && pricing.total > 0 && (
				<div className="border-t border-outline pt-3 space-y-1">
					{pricing.fullEdition && (
						<div className="flex justify-between text-sm text-on-surface-variant">
							<span>{t("ferias.stepDaySelect.fullEdition")}</span>
							<span>{money(pricing.total)}</span>
						</div>
					)}
					{pricing.fullWeeks > 0 && (
						<div className="flex justify-between text-sm text-on-surface-variant">
							<span>
								{t("ferias.stepDaySelect.fullWeeks", { count: String(pricing.fullWeeks) })}
							</span>
							<span>{money(pricing.fullWeeks * (pricing.weekPrice ?? 0))}</span>
						</div>
					)}
					{pricing.individualDays > 0 && (
						<div className="flex justify-between text-sm text-on-surface-variant">
							<span>
								{t("ferias.stepDaySelect.individualDays", {
									count: String(pricing.individualDays),
								})}
							</span>
							<span>{money(pricing.individualDays * pricing.dayPrice)}</span>
						</div>
					)}
					<div className="flex justify-between text-base font-semibold text-on-surface pt-1">
						<span>{t("common.total")}</span>
						<span>{money(pricing.total)}</span>
					</div>
				</div>
			)}
		</div>
	);
}
