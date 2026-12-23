import { useState } from "react";
import { useNavigate, useParams } from "react-router";
import { Alert, Button, EmptyState, Icon, LoadingState } from "@/components/ui";
import { IconButton } from "@/components/ui/IconButton";
import { usePanelBase, useReadOnly } from "@/contexts/ReadOnlyContext";
import { t } from "@/i18n";
import { todayIso } from "@/utils/dateUtils";
import { writeDraft } from "../attendance/attendanceDraft";
import { trainingDay, trainingState, trainingsOf, trainingToOpen } from "../attendance/trainings";
import { lisbonParts } from "../calendar/calendarDates";
import { dayTitle } from "../components/CalendarAgenda";
import { PresenceSheet } from "../components/PresenceSheet";
import { SessionStrip } from "../components/SessionStrip";
import { type TrainingEdit, TrainingEditor } from "../components/TrainingEditor";
import { useTeamCalendar } from "../hooks/useTeamCalendar";
import { useTeamContext } from "./TeamContext";

/**
 * Presenças, where a team of the simple portal opens: the trainings as a row of days, and under it
 * who came to the open one. It starts on today's training, or the latest one; the training itself
 * can be changed, deleted or added from here.
 */
export function PresencesPage() {
	const { teamId } = useTeamContext();
	const { eventId } = useParams<{ eventId: string }>();
	const base = usePanelBase();
	const navigate = useNavigate();
	const readOnly = useReadOnly();
	const { calendar, loading, error, reload } = useTeamCalendar(teamId);
	const [edit, setEdit] = useState<TrainingEdit | null>(null);

	if (loading) return <LoadingState />;
	if (error || !calendar) return <Alert>{error ?? t("coach.calendar.errorLoad")}</Alert>;

	const today = todayIso();
	const trainings = trainingsOf(calendar.events);
	const training = eventId
		? trainings.find((x) => x.id === eventId)
		: trainingToOpen(trainings, today);
	const page = `${base}/equipas/${teamId}/presencas`;

	const editor = edit && (
		<TrainingEditor
			teamId={teamId}
			calendar={calendar}
			edit={edit}
			onClose={() => setEdit(null)}
			onCreated={async (created) => {
				await reload();
				setEdit(null);
				navigate(`${page}/${created.id}`, { replace: true });
			}}
			onChanged={async () => {
				await reload();
				setEdit(null);
			}}
			onDeleted={async () => {
				if ("training" in edit) writeDraft(edit.training.id, null);
				setEdit(null);
				navigate(page, { replace: true });
				await reload();
			}}
		/>
	);

	if (trainings.length === 0) {
		return (
			<>
				<EmptyState
					variant="card"
					message={t("coach.presences.noTrainings")}
					action={
						readOnly ? undefined : (
							<Button onClick={() => setEdit({ date: today })}>
								<Icon name="add" size={20} />
								{t("coach.trainings.add")}
							</Button>
						)
					}
				/>
				{editor}
			</>
		);
	}

	return (
		<div className="space-y-4">
			<SessionStrip
				trainings={trainings}
				selectedId={training?.id}
				today={today}
				hrefOf={(x) => `${page}/${x.id}`}
			/>

			{!training && <Alert tone="warning">{t("coach.presences.gone")}</Alert>}

			{training && (
				<>
					<header className="flex items-start justify-between gap-2">
						<div className="min-w-0">
							<h2 className="text-lg font-bold leading-tight text-on-surface first-letter:uppercase">
								{dayTitle(trainingDay(training))}
							</h2>
							<p className="mt-0.5 text-sm text-text-light">
								{[
									t("coach.presences.when", {
										start: lisbonParts(training.startsAt).time,
										end: lisbonParts(training.endsAt).time,
									}),
									training.location,
								]
									.filter(Boolean)
									.join(", ")}
							</p>
						</div>
						{!readOnly && (
							<div className="flex shrink-0 gap-2">
								<Button variant="outline" onClick={() => setEdit({ training })}>
									<Icon name="edit" size={18} />
									{t("coach.trainings.editShort")}
								</Button>
								<IconButton
									icon="add"
									label={t("coach.trainings.add")}
									size="md"
									bordered
									onClick={() => setEdit({ date: today })}
								/>
							</div>
						)}
					</header>

					{trainingState(training, today) === "next" ? (
						<div className="border border-border bg-surface p-4">
							<p className="font-semibold text-on-surface">{t("coach.presences.notYet")}</p>
							{!readOnly && (
								<p className="mt-1 text-sm text-text-light">{t("coach.presences.notYetHint")}</p>
							)}
						</div>
					) : (
						<PresenceSheet
							key={training.id}
							teamId={teamId}
							eventId={training.id}
							onSaved={() => void reload()}
						/>
					)}
				</>
			)}

			{editor}
		</div>
	);
}
