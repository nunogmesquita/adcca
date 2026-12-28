import { useMemo, useState } from "react";
import { Navigate, Outlet, useLocation, useNavigate, useOutletContext } from "react-router";
import {
	createEvent,
	deleteEvent,
	fetchAtStake,
	type TeamCalendar,
	type TeamEvent,
	type TeamEventInput,
	updateEvent,
} from "@/api/coachCalendar";
import { type SeasonPlan, saveSeasonPlan } from "@/api/coachPlan";
import { Alert, Button, CreateButton, LoadingState, NavTabs } from "@/components/ui";
import { useReadOnly } from "@/contexts/ReadOnlyContext";
import { t } from "@/i18n";
import { todayIso } from "@/utils/dateUtils";
import { lisbonParts } from "../calendar/calendarDates";
import { competitionLabel, defaultCompetitionId } from "../competitions";
import { A4ExportDialog } from "../components/A4ExportDialog";
import { EventDialog } from "../components/EventDialog";
import { EventMenuDialog } from "../components/EventMenuDialog";
import { SeasonPlanDialog } from "../components/SeasonPlanDialog";
import { useTeamCalendar } from "../hooks/useTeamCalendar";
import { eventHref, seasonLabel } from "../plan/seasonPlan";
import { usePlan } from "../plan/usePlan";
import { planSheets } from "../print/planSheets";
import { useTeamContext, useTeamFeatures } from "./TeamContext";

type ViewKey = "macro" | "meso" | "micro";

/** Year, month, week: the three cycles of a season, in the club's words. */
const VIEWS: { path: string; key: ViewKey }[] = [
	{ path: "macrociclo", key: "macro" },
	{ path: "mesociclo", key: "meso" },
	{ path: "microciclo", key: "micro" },
];

/** The sheet of `planSheets` that prints each view. */
const SHEET_OF_VIEW: Record<ViewKey, string> = { macro: "season", meso: "month", micro: "week" };

/** What the three views of Planos share. */
export interface PlansOutlet {
	/** Null for a team that does not plan; it still has its calendar. */
	readonly plan: SeasonPlan | null;
	readonly calendar: TeamCalendar;
	readonly today: string;
	readonly focus: string;
	readonly setFocus: (day: string) => void;
	readonly reload: () => Promise<void>;
	/** Opens the menu of an event: change it, open it, add another or delete it. */
	readonly selectEvent: (event: TeamEvent) => void;
	/** Opens what is on a day: its event, its events to choose from, or a new event when free. */
	readonly selectDay: (day: string) => void;
	/** Opens a new event on a day. */
	readonly addEvent: (date: string) => void;
}

/** The outlet of a team that plans, where the plan is there. */
export interface PlanOutlet extends PlansOutlet {
	readonly plan: SeasonPlan;
}

export function usePlansOutlet(): PlansOutlet {
	return useOutletContext<PlansOutlet>();
}

export function usePlanOutlet(): PlanOutlet {
	const outlet = usePlansOutlet();
	if (!outlet.plan) throw new Error("This view needs the plan of a team that plans.");
	return outlet as PlanOutlet;
}

/**
 * The Planos tab of a Futsal or Voleibol team, where a team's calendar and plan are one: Macrociclo (the season), Mesociclo (a
 * month) and Microciclo (a week). The trainings are there from the start, created from the team's
 * schedule. It adds and changes events, and holds what the three views share. Teams that plan see the plan in each
 * view; the others see the calendar alone.
 */
export function PlansLayout() {
	const {
		teamId,
		teamName,
		sport,
		schedule,
		competitions = [],
		reloadCompetitions,
	} = useTeamContext();
	const features = useTeamFeatures();
	const plans = features.planning !== "NONE";
	const {
		calendar,
		loading,
		error: calendarError,
		reload: reloadCalendar,
	} = useTeamCalendar(teamId);
	const { plan, error: planError, reload: reloadPlan } = usePlan(teamId, plans);
	const today = useMemo(() => todayIso(), []);
	const [focus, setFocus] = useState(today);
	const [editing, setEditing] = useState<{ event: TeamEvent | null; date: string } | null>(null);
	/** The events clicked, whose menu is open: one, or all of a day's. */
	const [picked, setPicked] = useState<{ events: TeamEvent[]; day: string } | null>(null);
	const navigate = useNavigate();
	const [exporting, setExporting] = useState(false);
	const [seasonOpen, setSeasonOpen] = useState(false);
	const readOnly = useReadOnly();
	const { pathname } = useLocation();
	const view = VIEWS.find((v) => pathname.endsWith(`/${v.path}`));
	const onMacro = view?.key === "macro";

	const error = planError ?? calendarError;
	if (loading) return <LoadingState />;
	if (error || !calendar) return <Alert>{error ?? t("coach.calendar.errorLoad")}</Alert>;
	if (plans && !plan) return <LoadingState />;

	const { settings, events } = calendar;
	const reload = async () => {
		await Promise.all([reloadCalendar(), reloadPlan()]);
	};

	const unscheduled = schedule?.length === 0 && !events.some((e) => e.type === "TRAINING");

	const trainingLocation =
		events.find((e) => e.type === "TRAINING" && e.location)?.location ?? null;
	const refresh = async () => {
		setEditing(null);
		setPicked(null);
		await reload();
	};
	const save = async (input: TeamEventInput) => {
		if (editing?.event) await updateEvent(teamId, editing.event.id, input);
		else await createEvent(teamId, input);
		await refresh();
		// A game's result or competition moves a table.
		if (input.type === "GAME") void reloadCompetitions?.();
	};

	const addEvent = (date: string) => {
		if (readOnly) return;
		setPicked(null);
		setEditing({ event: null, date });
	};
	const selectEvent = (event: TeamEvent) => {
		const href = eventHref(teamId, event);
		// Read-only, there is nothing to choose: the event opens, or shows what it says.
		if (readOnly && href) navigate(href);
		else setPicked({ events: [event], day: lisbonParts(event.startsAt).date });
	};

	const outlet: PlansOutlet = {
		plan,
		calendar,
		today,
		focus,
		setFocus,
		reload,
		selectEvent,
		selectDay: (day) => {
			const onDay = events.filter((e) => lisbonParts(e.startsAt).date === day);
			if (onDay.length === 1 && onDay[0]) selectEvent(onDay[0]);
			else if (onDay.length > 1) setPicked({ events: onDay, day });
			else addEvent(day);
		},
		addEvent,
	};

	return (
		<div className="space-y-4">
			<div className="flex flex-wrap items-center justify-between gap-3">
				<NavTabs
					variant="segmented"
					label={t("coach.plans.views")}
					tabs={VIEWS.map((view) => ({ to: view.path, label: t(`coach.plans.view.${view.key}`) }))}
				/>
				{/* On a phone the row fills the width, so the "+" keeps to the right as on other pages. */}
				<div className="flex flex-1 flex-wrap items-center gap-2 sm:flex-none">
					{plans && onMacro && !readOnly && (
						<Button variant="outline" onClick={() => setSeasonOpen(true)}>
							{t("coach.yearPlan.seasonButton")}
						</Button>
					)}
					{plans && (
						<Button variant="outline" onClick={() => setExporting(true)}>
							{t("coach.print.open")}
						</Button>
					)}
					{!readOnly && (
						<span className="ml-auto">
							<CreateButton
								label={t("coach.calendar.addEvent")}
								onClick={() => outlet.addEvent(focus)}
							/>
						</span>
					)}
				</div>
			</div>

			{unscheduled && <Alert tone="warning">{t("coach.calendar.noSchedule")}</Alert>}

			<Outlet context={outlet} />

			{picked && (
				<EventMenuDialog
					teamId={teamId}
					day={picked.day}
					events={picked.events}
					readOnly={readOnly}
					onEdit={(event) => {
						setPicked(null);
						setEditing({ event, date: picked.day });
					}}
					onAdd={addEvent}
					onDelete={async (event, scope) => {
						await deleteEvent(teamId, event.id, scope);
						await refresh();
						if (event.type === "GAME") void reloadCompetitions?.();
					}}
					loadAtStake={(event) => fetchAtStake(teamId, event.id)}
					onClose={() => setPicked(null)}
				/>
			)}
			{editing && (
				<EventDialog
					event={editing.event}
					defaults={{
						date: editing.date,
						location: trainingLocation,
						competitionId: defaultCompetitionId(competitions, calendar?.events ?? []),
						repeatUntil: calendar?.settings.trainingEnd,
					}}
					liveGame={features.liveGame}
					setScores={features.setScores}
					competitions={competitions}
					onSave={save}
					onDelete={
						editing.event
							? async (scope) => {
									await deleteEvent(teamId, editing.event?.id ?? "", scope);
									await refresh();
								}
							: undefined
					}
					loadAtStake={
						editing.event ? () => fetchAtStake(teamId, editing.event?.id ?? "") : undefined
					}
					onClose={() => setEditing(null)}
					attendanceHref={editing.event ? `../presencas/${editing.event.id}` : undefined}
					planHref={editing.event ? `../treinos/${editing.event.id}` : undefined}
					liveHref={
						editing.event && features.liveGame && features.games
							? `/treinador/equipas/${teamId}/jogos/${editing.event.id}/ao-vivo`
							: undefined
					}
				/>
			)}
			{seasonOpen && plan && (
				<SeasonPlanDialog
					plan={plan}
					onClose={() => setSeasonOpen(false)}
					onSave={async (input) => {
						await saveSeasonPlan(teamId, input);
						await reload();
					}}
				/>
			)}
			{exporting && plan && (
				<A4ExportDialog
					initial={view && SHEET_OF_VIEW[view.key]}
					onClose={() => setExporting(false)}
					sheets={planSheets({
						teamId,
						team: teamName,
						sport,
						season: seasonLabel(settings),
						competitions: competitions.map(competitionLabel),
						plan,
						calendar,
						focus,
						suggest: features.planning === "REQUIRED",
					})}
				/>
			)}
		</div>
	);
}

/** Where a team's cycles open: the week it is in. */
export function PlansIndex() {
	return <Navigate to="microciclo" replace />;
}
