import { useEffect, useState } from "react";
import { fetchWeekPlan, saveWeekPlan, type WeekPlan } from "@/api/coachPlan";
import { Alert, Icon } from "@/components/ui";
import { Button } from "@/components/ui/Button";
import { useReadOnly } from "@/contexts/ReadOnlyContext";
import { t } from "@/i18n";
import { addDays, lisbonParts, startOfWeek } from "../calendar/calendarDates";
import { gameResultLine } from "../calendar/eventStyle";
import { PeriodEvents } from "../components/PeriodEvents";
import { PlanBand } from "../components/PlanBand";
import { WeekGrid } from "../components/WeekGrid";
import { WeekObjectives } from "../components/WeekObjectives";
import { blockOn, weekNumber } from "../plan/seasonPlan";
import { usePlanOutlet } from "./PlansLayout";
import { useTeamContext, useTeamFeatures } from "./TeamContext";

/** A week of the plan, worked out from the calendar and each training's plan. */
export function PlanWeekPage() {
	const { teamId, teamName, sport } = useTeamContext();
	const features = useTeamFeatures();
	const { plan, calendar, focus, setFocus, editEvent } = usePlanOutlet();
	const readOnly = useReadOnly();
	const monday = startOfWeek(focus);
	const [week, setWeek] = useState<WeekPlan | null>(null);
	const [error, setError] = useState<string | null>(null);

	useEffect(() => {
		let cancelled = false;
		setWeek(null);
		setError(null);
		fetchWeekPlan(teamId, monday)
			.then((loaded) => !cancelled && setWeek(loaded))
			.catch((err) => {
				if (!cancelled) {
					setError(err instanceof Error ? err.message : t("coach.yearPlan.errorLoad"));
				}
			});
		return () => {
			cancelled = true;
		};
	}, [teamId, monday]);

	const number = weekNumber(calendar.settings.trainingStart, monday);
	const total = week?.sessions.reduce((sum, s) => sum + (s.plannedLoad ?? 0), 0) ?? 0;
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
			<div className="flex justify-end gap-2">
				<Button
					variant="outline"
					aria-label={t("coach.yearPlan.previousWeek")}
					onClick={() => setFocus(addDays(monday, -7))}
				>
					<Icon name="chevron_left" size={24} />
				</Button>
				<Button
					variant="outline"
					aria-label={t("coach.yearPlan.nextWeek")}
					onClick={() => setFocus(addDays(monday, 7))}
				>
					<Icon name="chevron_right" size={24} />
				</Button>
			</div>
			{error && <Alert>{error}</Alert>}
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
						teamId={teamId}
						monday={monday}
						events={calendar.events}
						blackouts={calendar.blackouts}
						sessions={week?.sessions ?? []}
						suggest={features.planning === "REQUIRED"}
					/>
				</div>
				<p className="px-3 pb-3 text-right text-sm text-text-light">
					{t("coach.yearPlan.weekLoad")}{" "}
					<strong className="tabular-nums text-on-surface">
						{t("coach.yearPlan.load", { load: total.toLocaleString("pt-PT") })}
					</strong>
				</p>
			</section>
			<PeriodEvents
				title={t("coach.plans.weekEvents")}
				events={weekEvents}
				blackouts={calendar.blackouts}
				onSelectEvent={editEvent}
			/>
			{week && (
				<WeekObjectives
					week={week}
					offered={block?.objectives ?? []}
					lastGame={lastGame ? gameResultLine(lastGame) : null}
					games={weekEvents.filter((e) => e.type === "GAME" && e.game)}
					teamId={teamId}
					readOnly={readOnly}
					onSave={async (input) => setWeek(await saveWeekPlan(teamId, monday, input))}
				/>
			)}
		</div>
	);
}
