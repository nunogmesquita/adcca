import { fetchWeekPlan, saveWeekPlan } from "@/api/coachPlan";
import { Alert } from "@/components/ui";
import { useReadOnly } from "@/contexts/ReadOnlyContext";
import { useAsync } from "@/hooks/useAsync";
import { t } from "@/i18n";
import { errorMessage } from "@/utils/errorMessage";
import { addDays, lisbonParts, startOfWeek } from "../calendar/calendarDates";
import { PeriodArrows } from "../components/PeriodArrows";
import { PeriodEvents } from "../components/PeriodEvents";
import { PlanBand } from "../components/PlanBand";
import { PlanLegend } from "../components/PlanLegend";
import { WeekGrid } from "../components/WeekGrid";
import { WeekObjectives } from "../components/WeekObjectives";
import { blockOn, weekNumber } from "../plan/seasonPlan";
import { usePlanOutlet } from "./PlansLayout";
import { useTeamContext, useTeamFeatures } from "./TeamContext";

/** A week of the plan, worked out from the calendar and each training's plan. */
export function PlanWeekPage() {
	const { teamId, teamName, sport } = useTeamContext();
	const features = useTeamFeatures();
	const { plan, calendar, today, focus, setFocus, selectEvent, addEvent } = usePlanOutlet();
	const readOnly = useReadOnly();
	const monday = startOfWeek(focus);
	const {
		data: week,
		status,
		error,
		setData: setWeek,
	} = useAsync(() => fetchWeekPlan(teamId, monday), [teamId, monday]);

	const number = weekNumber(calendar.settings.trainingStart, monday);
	const lastGame = calendar.events
		.filter(
			(e) =>
				e.type === "GAME" &&
				lisbonParts(e.startsAt).date < monday &&
				e.game?.result.goalsFor != null,
		)
		.at(-1);
	const weekEvents = calendar.events.filter((e) => {
		const day = lisbonParts(e.startsAt).date;
		return day >= monday && day <= addDays(monday, 6);
	});
	const block = blockOn(plan.blocks, monday) ?? blockOn(plan.blocks, addDays(monday, 6));

	return (
		<div className="space-y-3">
			<PeriodArrows
				previousLabel={t("coach.yearPlan.previousWeek")}
				nextLabel={t("coach.yearPlan.nextWeek")}
				onPrevious={() => setFocus(addDays(monday, -7))}
				onNext={() => setFocus(addDays(monday, 7))}
				onToday={monday === startOfWeek(today) ? undefined : () => setFocus(today)}
			/>
			{status === "error" && <Alert>{errorMessage(error, t("coach.yearPlan.errorLoad"))}</Alert>}
			<section
				className="border border-border bg-surface"
				aria-label={t("coach.yearPlan.weekTitle", { number: String(number) })}
			>
				<PlanBand
					team={teamName}
					title={t("coach.yearPlan.weekTitle", { number: String(number) })}
					detail={sport}
				/>
				<div className="p-1.5">
					<WeekGrid
						monday={monday}
						events={calendar.events}
						blackouts={calendar.blackouts}
						sessions={week?.sessions ?? []}
						suggest={features.planning === "REQUIRED"}
						onSelectEvent={selectEvent}
						onAddEvent={readOnly ? undefined : addEvent}
					/>
					<PlanLegend />
				</div>
			</section>
			<PeriodEvents
				title={t("coach.plans.weekEvents")}
				events={weekEvents}
				blackouts={calendar.blackouts}
				onSelectEvent={selectEvent}
			/>
			{week && (
				<WeekObjectives
					week={week}
					offered={block?.objectives ?? []}
					lastGame={lastGame ?? null}
					games={weekEvents.filter((e) => e.type === "GAME" && e.game)}
					teamId={teamId}
					readOnly={readOnly}
					onSave={async (input) => setWeek(await saveWeekPlan(teamId, monday, input))}
				/>
			)}
		</div>
	);
}
