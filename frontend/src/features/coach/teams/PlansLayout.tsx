import { useMemo, useState } from "react";
import { Navigate, NavLink, Outlet, useLocation, useOutletContext } from "react-router";
import {
	addTeamBlackout,
	createEvent,
	deleteEvent,
	fetchAtStake,
	generateTrainings,
	removeTeamBlackout,
	saveSeasonSettings,
	type TeamCalendar,
	type TeamEvent,
	type TeamEventInput,
	updateEvent,
} from "@/api/coachCalendar";
import { type SeasonPlan, saveSeasonPlan } from "@/api/coachPlan";
import { saveCompetitionDetails } from "@/api/coachTeams";
import { Alert, Button, CreateButton, LoadingState } from "@/components/ui";
import { useReadOnly } from "@/contexts/ReadOnlyContext";
import { t } from "@/i18n";
import { todayIso } from "@/utils/dateUtils";
import { lisbonParts } from "../calendar/calendarDates";
import { A4ExportDialog } from "../components/A4ExportDialog";
import { CalendarSettings } from "../components/CalendarSettings";
import { EventDialog } from "../components/EventDialog";
import { SeasonPlanDialog } from "../components/SeasonPlanDialog";
import { TrainingSetup } from "../components/TrainingSetup";
import { useTeamCalendar } from "../hooks/useTeamCalendar";
import { seasonLabel } from "../plan/seasonPlan";
import { usePlan } from "../plan/usePlan";
import { planSheets } from "../print/planSheets";
import { useTeamContext, useTeamFeatures } from "./TeamContext";

const LEAN_EVENT_TYPES = ["TRAINING", "MEETING_PARENTS", "OTHER"] as const;

type ViewKey = "macro" | "meso" | "micro";

/** Year, month, week: the three cycles of a season, in the club's words. */
const VIEWS: { path: string; key: ViewKey }[] = [
	{ path: "macrociclo", key: "macro" },
	{ path: "mesociclo", key: "meso" },
	{ path: "microciclo", key: "micro" },
];

/** What the three views of Planos share. */
export interface PlansOutlet {
	/** Null for a team that does not plan; it still has its calendar. */
	readonly plan: SeasonPlan | null;
	readonly calendar: TeamCalendar;
	readonly today: string;
	readonly focus: string;
	readonly setFocus: (day: string) => void;
	readonly reload: () => Promise<void>;
	/** Opens an event of the calendar to change or remove it. */
	readonly editEvent: (event: TeamEvent) => void;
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
 * The Planos tab, where a team's calendar and plan are one: Macrociclo (the season), Mesociclo (a
 * month) and Microciclo (a week). It sets the trainings up the first time, adds and changes events,
 * keeps the days off, and holds what the three views share. Teams that plan see the plan in each
 * view; the others see the calendar alone.
 */
export function PlansLayout() {
	const { teamId, teamName, sport, schedule, competition, onCompetitionChange } = useTeamContext();
	const features = useTeamFeatures();
	const lean = !features.full;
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
	const [notice, setNotice] = useState<string | null>(null);
	const [exporting, setExporting] = useState(false);
	const [seasonOpen, setSeasonOpen] = useState(false);
	const readOnly = useReadOnly();
	const onMacro = useLocation().pathname.endsWith("/macrociclo");

	const error = planError ?? calendarError;
	if (loading) return <LoadingState />;
	if (error || !calendar) return <Alert>{error ?? t("coach.calendar.errorLoad")}</Alert>;
	if (plans && !plan) return <LoadingState />;

	const { settings, events } = calendar;
	const reload = async () => {
		await Promise.all([reloadCalendar(), reloadPlan()]);
	};

	const generate = async () => {
		const created = await generateTrainings(teamId);
		setNotice(
			created > 0
				? t("coach.calendar.generated", { count: String(created) })
				: t("coach.calendar.generatedNone"),
		);
		await reload();
	};

	if (!settings.configured) {
		return (
			<section className="max-w-xl space-y-4 rounded-xl border border-border bg-surface p-5">
				<h2 className="text-lg font-semibold text-on-surface">{t("coach.calendar.setupTitle")}</h2>
				<p className="text-sm text-text-light">{t("coach.calendar.setupBody")}</p>
				{schedule && schedule.length === 0 ? (
					<Alert tone="warning">{t("coach.calendar.setupNoSchedule")}</Alert>
				) : (
					<TrainingSetup
						start={settings.trainingStart}
						end={settings.trainingEnd}
						onGenerate={generate}
					/>
				)}
			</section>
		);
	}

	const trainingLocation =
		events.find((e) => e.type === "TRAINING" && e.location)?.location ?? null;
	const refresh = async () => {
		setEditing(null);
		await reload();
	};
	const save = async (input: TeamEventInput) => {
		if (editing?.event) await updateEvent(teamId, editing.event.id, input);
		else await createEvent(teamId, input);
		await refresh();
	};
	const views = lean ? VIEWS.filter((v) => v.key !== "macro") : VIEWS;

	const outlet: PlansOutlet = {
		plan,
		calendar,
		today,
		focus,
		setFocus,
		reload,
		editEvent: (event) => setEditing({ event, date: lisbonParts(event.startsAt).date }),
		addEvent: (date) => setEditing({ event: null, date }),
	};

	return (
		<div className="space-y-4">
			<div className="flex flex-wrap items-center justify-between gap-3">
				<nav aria-label={t("coach.plans.views")} className="inline-flex border border-border">
					{views.map((view) => (
						<NavLink
							key={view.path}
							to={view.path}
							className={({ isActive }) =>
								`inline-flex min-h-11 items-center px-4 text-sm font-semibold ${
									isActive ? "bg-navy-fill text-on-navy-fill" : "bg-surface text-on-surface"
								}`
							}
						>
							{t(`coach.plans.view.${view.key}`)}
						</NavLink>
					))}
				</nav>
				<div className="flex flex-wrap items-center gap-2">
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
					<CreateButton
						label={t("coach.calendar.addEvent")}
						onClick={() => outlet.addEvent(focus)}
					/>
				</div>
			</div>

			{notice && <Alert tone="success">{notice}</Alert>}

			<Outlet context={outlet} />

			<CalendarSettings
				settings={settings}
				teamBlackouts={calendar.blackouts.filter((b) => b.teamId)}
				onGenerate={generate}
				onAddBlackout={async (blackout) => {
					await addTeamBlackout(teamId, blackout);
					await reload();
				}}
				onRemoveBlackout={async (id) => {
					await removeTeamBlackout(teamId, id);
					await reload();
				}}
				onToggleWellness={
					features.wellness
						? async (wellnessEnabled) => {
								await saveSeasonSettings(teamId, { wellnessEnabled });
								await reload();
							}
						: undefined
				}
			/>

			{editing && (
				<EventDialog
					event={editing.event}
					defaults={{ date: editing.date, location: trainingLocation }}
					liveGame={features.liveGame}
					setScores={features.setScores}
					teamName={teamName}
					competition={competition}
					onSave={save}
					onDelete={
						editing.event
							? async () => {
									await deleteEvent(teamId, editing.event?.id ?? "");
									await refresh();
								}
							: undefined
					}
					loadAtStake={
						editing.event ? () => fetchAtStake(teamId, editing.event?.id ?? "") : undefined
					}
					onClose={() => setEditing(null)}
					attendanceHref={editing.event ? `../presencas/${editing.event.id}` : undefined}
					planHref={editing.event && !lean ? `../treinos/${editing.event.id}` : undefined}
					eventTypes={lean ? LEAN_EVENT_TYPES : undefined}
				/>
			)}
			{seasonOpen && plan && (
				<SeasonPlanDialog
					plan={plan}
					competition={competition}
					onSaveCompetition={async (details) => {
						onCompetitionChange?.(await saveCompetitionDetails(teamId, details));
					}}
					onClose={() => setSeasonOpen(false)}
					onSave={async (input) => {
						await saveSeasonPlan(teamId, input);
						await reload();
					}}
				/>
			)}
			{exporting && plan && (
				<A4ExportDialog
					onClose={() => setExporting(false)}
					sheets={planSheets({
						teamId,
						team: teamName,
						sport,
						season: [seasonLabel(settings), competition?.competitionName]
							.filter(Boolean)
							.join(" · "),
						plan,
						calendar,
						focus,
						today,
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
