import { saveGameTactic } from "@/api/coachPlan";
import { Icon } from "@/components/ui";
import { Button } from "@/components/ui/Button";
import { useReadOnly } from "@/contexts/ReadOnlyContext";
import { t } from "@/i18n";
import { addMonths, lisbonParts, monthKey, monthStart } from "../calendar/calendarDates";
import { MonthGrid } from "../components/MonthGrid";
import { NextGamePanel } from "../components/NextGamePanel";
import { PeriodEvents } from "../components/PeriodEvents";
import { PlanBand } from "../components/PlanBand";
import { blockOn } from "../plan/seasonPlan";
import { usePlanOutlet } from "./PlansLayout";
import { useTeamContext, useTeamFeatures } from "./TeamContext";

const monthFormat = new Intl.DateTimeFormat("pt-PT", { month: "long", timeZone: "UTC" });

/** A month of the plan: the weeks, the next game, and the block in hand. */
export function PlanMonthPage() {
	const { teamId, teamName, tactics } = useTeamContext();
	const features = useTeamFeatures();
	const { plan, calendar, today, focus, setFocus, reload, editEvent } = usePlanOutlet();
	const readOnly = useReadOnly();
	const month = monthKey(focus);
	const first = monthStart(month);
	// biome-ignore lint/complexity/useMathMinMax: ISO date strings, not numbers
	const from = first > today ? first : today;
	const game =
		calendar.events.find(
			(e) =>
				e.type === "GAME" &&
				lisbonParts(e.startsAt).date >= from &&
				monthKey(lisbonParts(e.startsAt).date) === month,
		) ?? null;
	const block = blockOn(plan.blocks, from);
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
			<div className="grid grid-cols-1 items-start gap-4 lg:grid-cols-[minmax(0,1fr)_264px]">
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
				<aside className="space-y-3">
					<NextGamePanel
						game={game}
						readOnly={readOnly}
						tactics={features.tactics ? tactics : undefined}
						onSaveTactic={async (plannedTactic) => {
							await saveGameTactic(teamId, game?.id as string, plannedTactic);
							await reload();
						}}
					/>
					{block && (
						<section className="space-y-1 border border-border bg-surface p-3.5">
							<h2 className="text-base font-semibold text-on-surface">
								{t("coach.yearPlan.currentBlock")}
							</h2>
							<p className="font-semibold text-on-surface">{block.name}</p>
							<ul className="list-disc space-y-0.5 pl-4 text-sm text-text-light">
								{block.objectives.map((objective) => (
									<li key={objective}>{objective}</li>
								))}
							</ul>
						</section>
					)}
				</aside>
			</div>
			<PeriodEvents
				title={t("coach.plans.monthEvents")}
				events={calendar.events.filter((e) => monthKey(lisbonParts(e.startsAt).date) === month)}
				blackouts={calendar.blackouts}
				onSelectEvent={editEvent}
			/>
		</div>
	);
}
