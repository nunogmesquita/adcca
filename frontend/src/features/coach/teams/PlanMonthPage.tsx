import { useReadOnly } from "@/contexts/ReadOnlyContext";
import { t } from "@/i18n";
import { addMonths, lisbonParts, monthKey, monthStart } from "../calendar/calendarDates";
import { MonthGrid } from "../components/MonthGrid";
import { PeriodArrows } from "../components/PeriodArrows";
import { PeriodEvents } from "../components/PeriodEvents";
import { PlanBand } from "../components/PlanBand";
import { PlanLegend } from "../components/PlanLegend";
import { usePlanOutlet } from "./PlansLayout";
import { useTeamContext } from "./TeamContext";

const monthFormat = new Intl.DateTimeFormat("pt-PT", { month: "long", timeZone: "UTC" });

/** A month of the plan: its weeks across the whole width, and the month's events under them. */
export function PlanMonthPage() {
	const { teamName } = useTeamContext();
	const { plan, calendar, today, focus, setFocus, selectEvent, selectDay } = usePlanOutlet();
	const readOnly = useReadOnly();
	const month = monthKey(focus);
	const first = monthStart(month);
	const title = monthFormat.format(new Date(`${first}T00:00:00Z`));

	return (
		<div className="space-y-3">
			<PeriodArrows
				previousLabel={t("coach.yearPlan.previousMonth")}
				nextLabel={t("coach.yearPlan.nextMonth")}
				onPrevious={() => setFocus(monthStart(addMonths(month, -1)))}
				onNext={() => setFocus(monthStart(addMonths(month, 1)))}
				onToday={month === monthKey(today) ? undefined : () => setFocus(today)}
			/>
			<section
				className="min-w-0 border border-border bg-surface"
				aria-label={t("coach.yearPlan.monthTitle")}
			>
				<PlanBand team={teamName} title={t("coach.yearPlan.monthTitle")} detail={title} />
				<div className="p-1.5">
					<MonthGrid
						month={month}
						seasonStart={calendar.settings.trainingStart}
						events={calendar.events}
						blackouts={calendar.blackouts}
						blocks={plan.blocks}
						onSelectEvent={selectEvent}
						onSelectDay={selectDay}
						readOnly={readOnly}
					/>
					<PlanLegend />
				</div>
			</section>
			<PeriodEvents
				title={t("coach.plans.monthEvents")}
				events={calendar.events.filter((e) => monthKey(lisbonParts(e.startsAt).date) === month)}
				blackouts={calendar.blackouts}
				onSelectEvent={selectEvent}
			/>
		</div>
	);
}
