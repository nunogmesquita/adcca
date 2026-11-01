import { Link } from "react-router";
import type { Blackout, TeamEvent } from "@/api/coachCalendar";
import type { TrainingBlock } from "@/api/coachPlan";
import { t } from "@/i18n";
import { lisbonParts, monthGrid, startOfWeek } from "../calendar/calendarDates";
import { EVENT_CLASSES, eventLabel, gameTitle, PAUSE_CLASSES } from "../calendar/eventStyle";
import { matchDayLabel } from "../plan/matchDay";
import { blockOn, eventHref, eventsByDay, isPause, weekNumber } from "../plan/seasonPlan";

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
							className="flex flex-col justify-center gap-0.5 bg-surface-container-high p-2 text-sm font-bold text-navy dark:text-on-surface"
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
								{isPause(blackouts, day) ? (
									<span
										className={`flex min-h-[58px] flex-1 items-center justify-center text-[13px] ${PAUSE_CLASSES}`}
									>
										{t("coach.yearPlan.pause")}
									</span>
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
