import { useReadOnly } from "@/contexts/ReadOnlyContext";
import { t } from "@/i18n";
import { formatMonth } from "@/utils/dateUtils";
import { lisbonParts, monthKey } from "../calendar/calendarDates";
import { monthSteps } from "../calendar/periodSteps";
import { MonthGrid } from "../components/MonthGrid";
import { PeriodArrows } from "../components/PeriodArrows";
import { PeriodEvents } from "../components/PeriodEvents";
import { PlanBand } from "../components/PlanBand";
import { PlanLegend } from "../components/PlanLegend";
import { usePlanOutlet } from "./PlansLayout";
import { useTeamContext } from "./TeamContext";

/** A month of the plan: its weeks across the whole width, and the month's events under them. */
export function PlanMonthPage() {
	const { teamName } = useTeamContext();
	const { plan, calendar, today, focus, setFocus, selectEvent, selectDay } = usePlanOutlet();
	const readOnly = useReadOnly();
	const month = monthKey(focus);

	return (
		<div className="space-y-3">
			<PeriodArrows
				previousLabel={t("coach.yearPlan.previousMonth")}
				nextLabel={t("coach.yearPlan.nextMonth")}
				{...monthSteps({ focus, today, setFocus })}
			/>
			<section
				className="min-w-0 border border-border bg-surface"
				aria-label={t("coach.yearPlan.monthTitle")}
			>
				<PlanBand
					team={teamName}
					title={t("coach.yearPlan.monthTitle")}
					detail={formatMonth(month, "long")}
				/>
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
