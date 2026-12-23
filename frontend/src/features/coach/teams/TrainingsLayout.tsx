import { useState } from "react";
import { Navigate, Outlet, useLocation, useOutletContext } from "react-router";
import { deleteEvent, type TeamCalendar, type TeamEvent, updateEvent } from "@/api/coachCalendar";
import { Alert, CreateButton, LoadingState, NavTabs } from "@/components/ui";
import { usePanelBase, useReadOnly } from "@/contexts/ReadOnlyContext";
import { t } from "@/i18n";
import { todayIso } from "@/utils/dateUtils";
import { trainingDay, trainingsOf } from "../attendance/trainings";
import { EventDialog } from "../components/EventDialog";
import { type TrainingEdit, TrainingEditor } from "../components/TrainingEditor";
import { useTeamCalendar } from "../hooks/useTeamCalendar";
import { useTeamContext } from "./TeamContext";

const VIEWS = [
	{ path: "semana", key: "week" },
	{ path: "mes", key: "month" },
	{ path: "ano", key: "year" },
] as const;

/** What an event that is not a training can be changed into; Treinos itself only adds trainings. */
const OTHER_TYPES = ["MEETING_PARENTS", "OTHER"] as const;

/** What the three views of Treinos share. */
interface TrainingsOutlet {
	readonly calendar: TeamCalendar;
	/** Earliest first. */
	readonly trainings: readonly TeamEvent[];
	readonly today: string;
	/** The day whose week or month is shown, kept from one view to the other. */
	readonly focus: string;
	readonly setFocus: (day: string) => void;
	readonly reload: () => Promise<void>;
	readonly hrefOf: (training: TeamEvent) => string;
	/** These two are left out on a team the coach can only read. */
	readonly addTraining?: (day: string) => void;
	readonly openOther?: (event: TeamEvent) => void;
}

export const useTrainingsOutlet = () => useOutletContext<TrainingsOutlet>();

/**
 * The Treinos tab of the sports without the whole portal: the trainings of a week, a month or the
 * year. They are there from the start, created from the team's schedule; here the coach adds one,
 * opens one, or deletes several.
 */
export function TrainingsLayout() {
	const { teamId, schedule } = useTeamContext();
	const base = usePanelBase();
	const readOnly = useReadOnly();
	const { calendar, loading, error, reload } = useTeamCalendar(teamId);
	const today = todayIso();
	const [focus, setFocus] = useState(today);
	const [edit, setEdit] = useState<TrainingEdit | null>(null);
	const [other, setOther] = useState<TeamEvent | null>(null);

	if (loading) return <LoadingState />;
	if (error || !calendar) return <Alert>{error ?? t("coach.calendar.errorLoad")}</Alert>;

	const trainings = trainingsOf(calendar.events);
	const done = async () => {
		await reload();
		setEdit(null);
		setOther(null);
	};
	const outlet: TrainingsOutlet = {
		calendar,
		trainings,
		today,
		focus,
		setFocus,
		reload,
		hrefOf: (training) => `${base}/equipas/${teamId}/presencas/${training.id}`,
		addTraining: readOnly ? undefined : (date) => setEdit({ date }),
		openOther: readOnly ? undefined : setOther,
	};

	return (
		<div className="space-y-4">
			<div className="flex items-center justify-between gap-3">
				<NavTabs
					variant="segmented"
					replace
					label={t("coach.trainings.views")}
					tabs={VIEWS.map((v) => ({ to: v.path, label: t(`coach.trainings.view.${v.key}`) }))}
				/>
				{!readOnly && (
					<CreateButton label={t("coach.trainings.add")} onClick={() => setEdit({ date: today })} />
				)}
			</div>

			{schedule?.length === 0 && trainings.length === 0 && (
				<Alert tone="warning">{t("coach.calendar.noSchedule")}</Alert>
			)}

			<Outlet context={outlet} />

			{edit && (
				<TrainingEditor
					teamId={teamId}
					calendar={calendar}
					edit={edit}
					onClose={() => setEdit(null)}
					onCreated={async (created) => {
						setFocus(trainingDay(created));
						await done();
					}}
					onChanged={done}
					onDeleted={done}
				/>
			)}
			{other && (
				<EventDialog
					event={other}
					defaults={{ date: trainingDay(other), location: other.location }}
					eventTypes={OTHER_TYPES}
					onSave={async (input) => {
						await updateEvent(teamId, other.id, input);
						await done();
					}}
					onDelete={async (scope) => {
						await deleteEvent(teamId, other.id, scope);
						await done();
					}}
					onClose={() => setOther(null)}
				/>
			)}
		</div>
	);
}

const OLD_VIEWS: Record<string, string> = {
	microciclo: "semana",
	mesociclo: "mes",
	macrociclo: "ano",
};

/** Planos and its cycles, for a team that now has Treinos: the same period, in its place. */
export function PlansToTrainings() {
	const { teamId } = useTeamContext();
	const base = usePanelBase();
	const view = OLD_VIEWS[useLocation().pathname.split("/").filter(Boolean).at(-1) ?? ""] ?? "mes";
	return <Navigate to={`${base}/equipas/${teamId}/treinos/${view}`} replace />;
}
