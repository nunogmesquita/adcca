import type { Blackout, TeamEvent } from "@/api/coachCalendar";
import type { TrainingBlock } from "@/api/coachPlan";
import { useIsPhone } from "@/hooks/useMediaQuery";
import { t } from "@/i18n";
import { lisbonParts, monthGrid, startOfWeek } from "../calendar/calendarDates";
import {
	eventClasses,
	eventLabel,
	gameTitle,
	HOLIDAY_CLASSES,
	PAUSE_CLASSES,
} from "../calendar/eventStyle";
import { matchDayLabel } from "../plan/matchDay";
import { blackoutOn, blockOn, eventsByDay, isPause, weekNumber } from "../plan/seasonPlan";
import { dayTitle } from "./CalendarAgenda";
import { HolidayStrip } from "./HolidayStrip";

const WEEKDAYS = ["mon", "tue", "wed", "thu", "fri", "sat", "sun"] as const;

interface MonthGridProps {
	/** Such as "2026-11". */
	readonly month: string;
	readonly seasonStart: string;
	readonly events: readonly TeamEvent[];
	readonly blackouts: readonly Blackout[];
	readonly blocks: readonly TrainingBlock[];
	readonly onSelectEvent: (event: TeamEvent) => void;
	/** A click on a day itself: a free day, or a pause, which may still have events on it. */
	readonly onSelectDay: (day: string) => void;
	/** Nothing can be added, so a day with nothing on does nothing. */
	readonly readOnly?: boolean;
}

/** A month as the club plans it on paper: weeks down, days across, the block beside each week. */
export function MonthGrid({
	month,
	seasonStart,
	events,
	blackouts,
	blocks,
	onSelectEvent,
	onSelectDay,
	readOnly = false,
}: MonthGridProps) {
	const isPhone = useIsPhone();
	const byDay = eventsByDay(events);
	const gameDays = new Set(
		events.filter((e) => e.type === "GAME").map((e) => lisbonParts(e.startsAt).date),
	);

	const slot = (event: TeamEvent) => {
		const { date, time } = lisbonParts(event.startsAt);
		const when = time.replace(":", "h");
		const game = event.type === "GAME" && event.game;
		const line = () => {
			if (event.type !== "TRAINING") return event.location ?? "";
			const ut = eventLabel(event);
			const j = matchDayLabel(date, gameDays);
			return j ? `${ut}, ${j}` : ut;
		};
		return (
			<button
				key={event.id}
				type="button"
				onClick={() => onSelectEvent(event)}
				className={`block w-full flex-1 cursor-pointer transition hover:brightness-95 p-1.5 text-center text-[13px] font-semibold leading-tight ${eventClasses(event)}`}
			>
				{game ? gameTitle(game) : t(`coach.calendar.type.${event.type}`)}
				<small className="block text-xs font-medium">
					{event.type === "TRAINING" ? `${when} ${line()}` : `${when} ${line()}`.trim()}
				</small>
			</button>
		);
	};

	/** What a day with no event shown says; it opens the day unless there is nothing to do there. */
	const dayCell = (day: string, className: string, label: string) =>
		readOnly && !byDay.has(day) ? (
			<span className={className}>{label}</span>
		) : (
			<button
				type="button"
				onClick={() => onSelectDay(day)}
				aria-label={
					byDay.has(day)
						? `${label}, ${dayTitle(day)}`
						: `${label}. ${t("coach.yearPlan.addEventOn", { day: dayTitle(day) })}`
				}
				className={`cursor-pointer transition hover:brightness-95 ${className}`}
			>
				{label}
			</button>
		);

	/** A day the team doesn't train: any blackout that is not a national holiday. */
	const isTeamPause = (day: string) => {
		const off = blackoutOn(blackouts, day);
		return off != null && off.kind !== "HOLIDAY";
	};

	if (isPhone) {
		// A phone lists the weeks down the page; each shows only its days with something on.
		return (
			<div className="space-y-3">
				{monthGrid(month).map((days) => {
					const monday = startOfWeek(days[0] as string);
					const inMonth = days.filter((day) => day.startsWith(month));
					const busy = days.filter(
						(day) => day.startsWith(month) && (isPause(blackouts, day) || byDay.has(day)),
					);
					return (
						<section key={monday} className="rounded-lg border border-border bg-surface">
							<h3 className="flex flex-wrap items-baseline justify-between gap-x-2 bg-surface-container-high px-3 py-2 text-sm font-bold text-navy-ink">
								{t("coach.yearPlan.weekLabel", { number: String(weekNumber(seasonStart, monday)) })}
								<small className="text-xs font-medium text-text-light">
									{days.map((d) => blockOn(blocks, d)).find(Boolean)?.name}
								</small>
							</h3>
							{busy.length === 0 && readOnly && (
								<p className="px-3 py-2 text-sm text-text-light">{t("coach.yearPlan.rest")}</p>
							)}
							{busy.length > 0 && (
								<ul className="divide-y divide-border">
									{busy.map((day) => (
										<li key={day} className="flex items-stretch gap-2 p-2">
											<span className="flex w-12 shrink-0 flex-col items-center justify-center text-xs font-bold text-text-light">
												{t(
													`coach.yearPlan.weekday.${WEEKDAYS[days.indexOf(day)] as (typeof WEEKDAYS)[number]}`,
												).slice(0, 3)}
												<span className="text-base tabular-nums text-on-surface">
													{Number(day.slice(8))}
												</span>
											</span>
											<div className="flex min-w-0 flex-1 flex-col gap-0.5">
												{isTeamPause(day) ? (
													dayCell(
														day,
														`min-h-11 p-2 text-center text-[13px] ${PAUSE_CLASSES}`,
														t("coach.yearPlan.pause"),
													)
												) : (
													<>
														{blackoutOn(blackouts, day)?.kind === "HOLIDAY" &&
															(byDay.has(day) ? (
																<HolidayStrip />
															) : (
																dayCell(
																	day,
																	`min-h-11 p-2 text-center text-[13px] ${HOLIDAY_CLASSES}`,
																	t("coach.yearPlan.holiday"),
																)
															))}
														{byDay.get(day)?.map(slot)}
													</>
												)}
											</div>
										</li>
									))}
								</ul>
							)}
							{!readOnly && busy.length < inMonth.length && (
								<div className="flex flex-wrap items-center gap-1.5 border-t border-border p-2">
									<span className="text-xs text-text-light">{t("coach.yearPlan.freeDays")}</span>
									{inMonth
										.filter((day) => !busy.includes(day))
										.map((day) => (
											<button
												key={day}
												type="button"
												onClick={() => onSelectDay(day)}
												aria-label={t("coach.yearPlan.addEventOn", { day: dayTitle(day) })}
												className="min-h-11 min-w-11 cursor-pointer bg-surface-container px-2 text-xs font-semibold tabular-nums text-on-surface"
											>
												{t(
													`coach.yearPlan.weekday.${WEEKDAYS[days.indexOf(day)] as (typeof WEEKDAYS)[number]}`,
												).slice(0, 3)}{" "}
												{Number(day.slice(8))}
											</button>
										))}
								</div>
							)}
						</section>
					);
				})}
			</div>
		);
	}

	return (
		<div className="overflow-x-auto">
			<div className="grid min-w-[760px] grid-cols-[112px_repeat(7,minmax(0,1fr))] gap-0.5">
				<span className="bg-primary-dark" />
				{WEEKDAYS.map((day) => (
					<span
						key={day}
						className="bg-primary-dark px-2 py-1.5 text-center text-[13px] font-bold text-white"
					>
						{t(`coach.yearPlan.weekday.${day}`)}
					</span>
				))}
				{monthGrid(month).map((days) => {
					const monday = startOfWeek(days[0] as string);
					return [
						<span
							key={`week-${monday}`}
							className="flex flex-col justify-center gap-0.5 bg-surface-container-high p-2 text-sm font-bold text-navy-ink"
						>
							{t("coach.yearPlan.weekLabel", { number: String(weekNumber(seasonStart, monday)) })}
							<small className="text-xs font-medium leading-tight text-text-light">
								{days.map((d) => blockOn(blocks, d)).find(Boolean)?.name}
							</small>
						</span>,
						...days.map((day) => (
							<div key={day} className="flex min-w-0 flex-col border border-border bg-surface">
								<span
									className={`bg-surface-container px-1.5 text-right text-xs tabular-nums text-text-light ${
										day.startsWith(month) ? "" : "opacity-60"
									}`}
								>
									{Number(day.slice(8))}
								</span>
								{isTeamPause(day) ? (
									dayCell(
										day,
										`flex min-h-[58px] flex-1 items-center justify-center text-[13px] ${PAUSE_CLASSES}`,
										t("coach.yearPlan.pause"),
									)
								) : blackoutOn(blackouts, day)?.kind === "HOLIDAY" ? (
									byDay.has(day) ? (
										<>
											<HolidayStrip />
											{byDay.get(day)?.map(slot)}
										</>
									) : (
										dayCell(
											day,
											`flex min-h-[58px] flex-1 items-center justify-center p-1 text-[13px] ${HOLIDAY_CLASSES}`,
											t("coach.yearPlan.holiday"),
										)
									)
								) : (
									(byDay.get(day)?.map(slot) ??
									dayCell(
										day,
										"flex min-h-[58px] flex-1 items-center justify-center text-[13px] text-text-light",
										t("coach.yearPlan.rest"),
									))
								)}
							</div>
						)),
					];
				})}
			</div>
		</div>
	);
}
