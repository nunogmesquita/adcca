import { Link } from "react-router";
import type { Blackout, TeamEvent } from "@/api/coachCalendar";
import type { TrainingBlock } from "@/api/coachPlan";
import { useIsPhone } from "@/hooks/useMediaQuery";
import { t } from "@/i18n";
import { lisbonParts, monthGrid, startOfWeek } from "../calendar/calendarDates";
import {
	EVENT_CLASSES,
	eventLabel,
	gameTitle,
	HOLIDAY_CLASSES,
	PAUSE_CLASSES,
} from "../calendar/eventStyle";
import { matchDayLabel } from "../plan/matchDay";
import {
	blackoutOn,
	blockOn,
	eventHref,
	eventsByDay,
	isPause,
	weekNumber,
} from "../plan/seasonPlan";
import { HolidayStrip } from "./HolidayStrip";

const WEEKDAYS = ["mon", "tue", "wed", "thu", "fri", "sat", "sun"] as const;

interface MonthGridProps {
	readonly teamId: string;
	/** Such as "2026-11". */
	readonly month: string;
	readonly seasonStart: string;
	readonly events: readonly TeamEvent[];
	readonly blackouts: readonly Blackout[];
	readonly blocks: readonly TrainingBlock[];
}

/** A month as the club plans it on paper: weeks down, days across, the block beside each week. */
export function MonthGrid({
	teamId,
	month,
	seasonStart,
	events,
	blackouts,
	blocks,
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
			<Link
				key={event.id}
				to={eventHref(teamId, event)}
				className={`block flex-1 p-1.5 text-center text-[13px] font-semibold leading-tight ${EVENT_CLASSES[event.type]}`}
			>
				{game ? gameTitle(game) : t(`coach.calendar.type.${event.type}`)}
				<small className="block text-xs font-medium">
					{event.type === "TRAINING" ? `${when} ${line()}` : `${when} ${line()}`.trim()}
				</small>
			</Link>
		);
	};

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
							{busy.length === 0 ? (
								<p className="px-3 py-2 text-sm text-text-light">{t("coach.yearPlan.rest")}</p>
							) : (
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
													<span className={`p-2 text-center text-[13px] ${PAUSE_CLASSES}`}>
														{t("coach.yearPlan.pause")}
													</span>
												) : (
													<>
														{blackoutOn(blackouts, day)?.kind === "HOLIDAY" &&
															(byDay.has(day) ? (
																<HolidayStrip />
															) : (
																<span className={`p-2 text-center text-[13px] ${HOLIDAY_CLASSES}`}>
																	{t("coach.yearPlan.holiday")}
																</span>
															))}
														{byDay.get(day)?.map(slot)}
													</>
												)}
											</div>
										</li>
									))}
								</ul>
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
									<span
										className={`flex min-h-[58px] flex-1 items-center justify-center text-[13px] ${PAUSE_CLASSES}`}
									>
										{t("coach.yearPlan.pause")}
									</span>
								) : blackoutOn(blackouts, day)?.kind === "HOLIDAY" ? (
									byDay.has(day) ? (
										<>
											<HolidayStrip />
											{byDay.get(day)?.map(slot)}
										</>
									) : (
										<span
											className={`flex min-h-[58px] flex-1 items-center justify-center p-1 text-[13px] ${HOLIDAY_CLASSES}`}
										>
											{t("coach.yearPlan.holiday")}
										</span>
									)
								) : (
									(byDay.get(day)?.map(slot) ?? (
										<span className="flex min-h-[58px] flex-1 items-center justify-center text-[13px] text-text-light">
											{t("coach.yearPlan.rest")}
										</span>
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
