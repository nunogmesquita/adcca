import { Icon } from "@/components/ui";
import { Button } from "@/components/ui/Button";
import { t } from "@/i18n";
import { addMonths, lisbonParts, monthKey, monthStart } from "../calendar/calendarDates";
import { MonthGrid } from "../components/MonthGrid";
import { PeriodEvents } from "../components/PeriodEvents";
import { PlanBand } from "../components/PlanBand";
import { usePlanOutlet } from "./PlansLayout";
import { useTeamContext } from "./TeamContext";

const monthFormat = new Intl.DateTimeFormat("pt-PT", { month: "long", timeZone: "UTC" });

/** A month of the plan: its weeks across the whole width, and the month's events under them. */
export function PlanMonthPage() {
	const { teamId, teamName } = useTeamContext();
	const { plan, calendar, focus, setFocus, editEvent } = usePlanOutlet();
	const month = monthKey(focus);
	const first = monthStart(month);
	const title = monthFormat.format(new Date(`${first}T00:00:00Z`));

	return (
		<div className="space-y-3">
			<div className="flex justify-end gap-2">
				<Button
					variant="outline"
					aria-label={t("coach.yearPlan.previousMonth")}
					onClick={() => setFocus(monthStart(addMonths(month, -1)))}
				>
					<Icon name="chevron_left" size={24} />
				</Button>
				<Button
					variant="outline"
					aria-label={t("coach.yearPlan.nextMonth")}
					onClick={() => setFocus(monthStart(addMonths(month, 1)))}
				>
					<Icon name="chevron_right" size={24} />
				</Button>
			</div>
			<section
				className="min-w-0 border border-border bg-surface"
				aria-label={t("coach.yearPlan.monthTitle")}
			>
				<PlanBand team={teamName} title={t("coach.yearPlan.monthTitle")} detail={title} />
				<div className="p-1.5">
					<MonthGrid
						teamId={teamId}
						month={month}
						seasonStart={calendar.settings.trainingStart}
						events={calendar.events}
						blackouts={calendar.blackouts}
						blocks={plan.blocks}
					/>
				</div>
			</section>
			<PeriodEvents
				title={t("coach.plans.monthEvents")}
				events={calendar.events.filter((e) => monthKey(lisbonParts(e.startsAt).date) === month)}
				blackouts={calendar.blackouts}
				onSelectEvent={editEvent}
			/>
		</div>
	);
}
