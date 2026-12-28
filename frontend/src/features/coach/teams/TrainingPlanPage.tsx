import {
	DndContext,
	type DragEndEvent,
	PointerSensor,
	TouchSensor,
	useSensor,
	useSensors,
} from "@dnd-kit/core";
import { useCallback, useEffect, useState } from "react";
import { useLocation, useNavigate, useParams } from "react-router";
import { deleteEvent, updateEvent } from "@/api/coachCalendar";
import {
	createExercise,
	fetchExercise,
	fetchExercises,
	UT_PARTS,
	type UtPart,
	updateExercise,
	uploadDiagram,
} from "@/api/coachLibrary";
import { fetchPhysicalOverview, type PhysicalAthlete } from "@/api/coachPhysical";
import {
	createTemplate,
	deletePlan,
	deleteTemplate,
	fetchPlan,
	fetchPlanBase,
	fetchPlannedTrainings,
	fetchPlanSourceTeams,
	fetchTemplate,
	fetchTemplates,
	type PlanBase,
	savePlan,
} from "@/api/coachPlans";
import { TextAreaField } from "@/components/form/TextAreaField";
import { Alert, Button, ConfirmDialog, Icon, LoadingState, ToggleSwitch } from "@/components/ui";
import { useReadOnly } from "@/contexts/ReadOnlyContext";
import { t } from "@/i18n";
import { minutesText } from "@/utils/duration";
import { FUTSAL } from "@/utils/sportRules";
import { lisbonParts } from "../calendar/calendarDates";
import { dayTitle } from "../components/CalendarAgenda";
import { EventDialog } from "../components/EventDialog";
import { HistoryBackLink } from "../components/HistoryBackLink";
import { LibraryPicker } from "../components/LibraryPicker";
import { PlanBaseDialog } from "../components/PlanBaseDialog";
import { PlanExerciseCard } from "../components/PlanExerciseCard";
import { PlanExerciseDialog } from "../components/PlanExerciseDialog";
import { PlanLane } from "../components/PlanLane";
import { PlanMaterials } from "../components/PlanMaterials";
import { PlanVolumeSummary } from "../components/PlanVolumeSummary";
import { SaveTemplateDialog } from "../components/SaveTemplateDialog";
import { TrainingTabs } from "../components/TrainingTabs";
import { UtAfterPanel } from "../components/UtAfterPanel";
import { UtContextPanel } from "../components/UtContextPanel";
import { UtGoalsField } from "../components/UtGoalsField";
import { useTeamCalendar } from "../hooks/useTeamCalendar";
import { ableCount } from "../physical/rtp";
import { matchDayLabel } from "../plan/matchDay";
import { seasonLabel } from "../plan/seasonPlan";
import {
	addExercise,
	canMove,
	type DraftExercise,
	draftFromBase,
	draftFromPlan,
	dropInPart,
	dropOnExercise,
	emptyDraft,
	fitAgainst,
	fromLibrary,
	isDirty,
	LANES,
	type Lane,
	laneExercises,
	laneMinutes,
	moveExercise,
	type PlanDraft,
	partMinutes,
	planMaterials,
	removeExercise,
	replaceExercise,
	toggleNotDone,
	toSaveInput,
	toTemplateInput,
	volumes,
} from "../plan/utPlan";
import { a4Assets, imageAsPng } from "../print/a4Assets";
import { downloadPdf } from "../print/a4Output";
import { pdfSheet } from "../print/pdfSheet";
import { sessionSheet } from "../print/sessionSheet";
import { useCoachProfile } from "../profile/CoachProfileContext";
import { useReferencial } from "../referencial/useReferencial";
import { useTeamContext, useTeamFeatures } from "./TeamContext";

const MS_PER_MINUTE = 60_000;

type Dialog =
	| {
			kind: "exercise";
			exercise: DraftExercise | null;
			part: (typeof UT_PARTS)[number];
			lane: Lane;
			/** A library exercise not yet in the plan. */
			adding?: boolean;
	  }
	| { kind: "library"; part: (typeof UT_PARTS)[number]; lane: Lane }
	| { kind: "base" }
	| { kind: "saveTemplate" }
	| { kind: "delete" }
	| { kind: "when" };

const inLibrary = async (input: Parameters<typeof createExercise>[0]) => {
	const created = await createExercise(input);
	return { id: created.id, currentVersion: created.currentVersion, diagramUrl: created.diagramUrl };
};

const updateInLibrary = async (id: string, input: Parameters<typeof createExercise>[0]) => {
	const updated = await updateExercise(id, input);
	return { id: updated.id, currentVersion: updated.currentVersion, diagramUrl: updated.diagramUrl };
};

/** The plan of one training: objectives, material, exercises in three parts, and the notes after. */
export function TrainingPlanPage() {
	const navigate = useNavigate();
	const location = useLocation();
	const { teamId, teamName, sport } = useTeamContext();
	const features = useTeamFeatures();
	const tagged = features.tagging;
	const { profile } = useCoachProfile();
	const { eventId = "" } = useParams<{ eventId: string }>();
	const {
		calendar,
		loading: calendarLoading,
		error: calendarError,
		reload: reloadCalendar,
	} = useTeamCalendar(teamId);
	const [saved, setSaved] = useState<PlanDraft | null>(null);
	const [version, setVersion] = useState<number | null>(null);
	const [exists, setExists] = useState(false);
	const [draft, setDraft] = useState<PlanDraft>(emptyDraft());
	const [loadError, setLoadError] = useState<string | null>(null);
	const [error, setError] = useState<string | null>(null);
	const [saving, setSaving] = useState(false);
	const [downloading, setDownloading] = useState(false);
	const [justSaved, setJustSaved] = useState(false);
	const [dialog, setDialog] = useState<Dialog | null>(null);
	const readOnly = useReadOnly();
	const [squad, setSquad] = useState<PhysicalAthlete[]>([]);

	useEffect(() => {
		let current = true;
		fetchPhysicalOverview(teamId)
			.then((athletes) => {
				if (current) setSquad(athletes);
			})
			.catch(() => undefined);
		return () => {
			current = false;
		};
	}, [teamId]);

	/** Only where the exercise has a control-chaos level and someone is on the way back. */
	const ableText = (controlChaos: number | null | undefined) => {
		if (controlChaos == null || !squad.some((a) => a.injury !== null)) return null;
		return t("coach.plan.ableToTakePart", {
			able: String(ableCount(squad, controlChaos)),
			total: String(squad.length),
		});
	};
	const referencial = useReferencial();

	useEffect(() => {
		let current = true;
		fetchPlan(teamId, eventId)
			.then((plan) => {
				if (!current) return;
				const loaded = draftFromPlan(plan);
				setSaved(loaded);
				setDraft(loaded);
				setVersion(plan.version);
				setExists(plan.exists);
			})
			.catch((err) => {
				if (current) setLoadError(err instanceof Error ? err.message : t("coach.plan.errorLoad"));
			});
		return () => {
			current = false;
		};
	}, [teamId, eventId]);

	const change = (next: PlanDraft) => {
		setDraft(next);
		setJustSaved(false);
	};

	// Futsal trains the goalkeepers apart, at the same time, unless the coach turns that off;
	// other sports have one lane.
	const canSplit = sport === FUTSAL;
	const lanes: readonly Lane[] = canSplit && draft.splitGoalkeepers ? LANES : ["field"];

	// A small move first, so a tap on the handle or a scroll on a tablet is not a drag.
	const dragSensors = useSensors(
		useSensor(PointerSensor, { activationConstraint: { distance: 8 } }),
		useSensor(TouchSensor, { activationConstraint: { delay: 200, tolerance: 8 } }),
	);
	const onDragEnd = ({ active, over }: DragEndEvent) => {
		if (!over) return;
		const key = String(active.id);
		const [kind, target, lane] = String(over.id).split(":") as [string, string, Lane];
		const next =
			kind === "part"
				? dropInPart(draft, key, target as UtPart, lane)
				: dropOnExercise(draft, key, target);
		if (next !== draft) change(next);
	};

	// The team's own sport's library and templates only.
	const searchLibrary = useCallback(
		(filters: Parameters<typeof fetchExercises>[0]) => fetchExercises({ ...filters, sport }),
		[sport],
	);
	const loadTemplates = useCallback(() => fetchTemplates(sport), [sport]);
	const loadSourceTeams = useCallback(() => fetchPlanSourceTeams(teamId), [teamId]);
	const loadTrainings = useCallback(
		(sourceTeamId: string) => fetchPlannedTrainings(teamId, sourceTeamId),
		[teamId],
	);
	const createInLibrary = useCallback(
		(input: Parameters<typeof createExercise>[0]) => inLibrary({ ...input, sport }),
		[sport],
	);

	const event = calendar?.events.find((e) => e.id === eventId && e.type === "TRAINING");
	if (calendarLoading || (!saved && !loadError)) {
		return <LoadingState />;
	}
	const failure = calendarError ?? loadError;
	if (failure || !event || !saved) return <Alert>{failure ?? t("coach.plan.notTraining")}</Alert>;

	const start = lisbonParts(event.startsAt);
	const end = lisbonParts(event.endsAt);
	const sessionMinutes = Math.round(
		(new Date(event.endsAt).getTime() - new Date(event.startsAt).getTime()) / MS_PER_MINUTE,
	);
	const dirty = isDirty(draft, saved);
	const rows = new Map(volumes(draft).map((row) => [row.key, row]));
	let status = "";
	if (dirty) status = t("coach.plan.unsaved");
	else if (justSaved) status = t("coach.plan.saved");

	const save = async () => {
		setSaving(true);
		setError(null);
		try {
			const plan = await savePlan(teamId, eventId, toSaveInput(draft, version));
			const next = draftFromPlan(plan);
			setSaved(next);
			setDraft(next);
			setVersion(plan.version);
			setExists(true);
			setJustSaved(true);
		} catch (err) {
			setError(err instanceof Error ? err.message : t("coach.plan.errorSave"));
		} finally {
			setSaving(false);
		}
	};

	const remove = async () => {
		setDialog(null);
		try {
			await deletePlan(teamId, eventId);
			const blank = emptyDraft();
			setSaved(blank);
			setDraft(blank);
			setVersion(null);
			setExists(false);
			setJustSaved(false);
		} catch (err) {
			setError(err instanceof Error ? err.message : t("coach.plan.errorDelete"));
		}
	};

	/** Opens the picked exercise so its part and load in this training can be said. */
	const pickFromLibrary = async (id: string, part: (typeof UT_PARTS)[number], lane: Lane) => {
		setDialog(null);
		try {
			const copy = fromLibrary(await fetchExercise(id));
			const exercise = { ...copy, content: { ...copy.content, part } };
			setDialog({ kind: "exercise", exercise, part, lane, adding: true });
		} catch (err) {
			setError(err instanceof Error ? err.message : t("coach.plan.picker.errorLoad"));
		}
	};

	const startFrom = async (base: Promise<PlanBase>) => {
		change(draftFromBase(draft, await base));
		setDialog(null);
	};

	const closeDialog = () => setDialog(null);

	/** The session on an A4 page, diagrams included, straight to the coach's downloads. */
	const download = async () => {
		if (!calendar) return;
		setDownloading(true);
		setError(null);
		try {
			const sheet = await pdfSheet(false, await a4Assets());
			const pictures = await Promise.all(
				draft.exercises.map(async ({ content }) => {
					const url = content.diagramUrl;
					const picture = url ? await imageAsPng(url) : null;
					return [content.diagramDocumentId, picture] as const;
				}),
			);
			const diagrams = new Map(
				pictures.flatMap(([id, picture]) => (id && picture ? [[id, picture] as const] : [])),
			);
			const gameDays = new Set(
				calendar.events.filter((e) => e.type === "GAME").map((e) => lisbonParts(e.startsAt).date),
			);
			sessionSheet(
				sheet,
				{
					team: teamName,
					season: seasonLabel(calendar.settings),
					event,
					draft,
					matchDay: matchDayLabel(start.date, gameDays),
					sessionMinutes,
					principleName: (code) =>
						referencial?.principles.find((p) => p.code === code)?.name ?? code,
					diagrams,
				},
				{ diagrams: true },
			);
			downloadPdf(sheet.blob(), `ut-${event.utNumber ?? start.date}.pdf`);
		} catch (err) {
			setError(err instanceof Error ? err.message : t("coach.print.error"));
		} finally {
			setDownloading(false);
		}
	};

	return (
		<div className="space-y-5">
			<HistoryBackLink fallback="../planos" />

			<header>
				<h2 className="text-lg font-semibold text-on-surface">
					{t("coach.plan.title")}
					{event.utNumber != null &&
						` · ${t("coach.calendar.utLabel", { number: String(event.utNumber) })}`}
				</h2>
				<button
					type="button"
					disabled={readOnly}
					onClick={() => setDialog({ kind: "when" })}
					title={t("coach.plan.changeWhen")}
					className="group mt-1 inline-flex min-h-11 cursor-pointer items-center gap-1.5 text-left text-sm text-text-light transition hover:text-primary"
				>
					<span className="first-letter:uppercase">
						{t("coach.plan.sessionLine", {
							day: dayTitle(start.date),
							start: start.time,
							end: end.time,
							minutes: String(sessionMinutes),
						})}
					</span>
					{!readOnly && <Icon name="edit" size={16} />}
					<span className="sr-only">{t("coach.plan.changeWhen")}</span>
				</button>
			</header>

			<TrainingTabs eventId={eventId} />

			{error && <Alert>{error}</Alert>}

			<PlanVolumeSummary fit={fitAgainst(draft, sessionMinutes)} />

			<fieldset disabled={readOnly} className="grid min-w-0 grid-cols-1 gap-4 sm:grid-cols-2">
				{tagged ? (
					<UtGoalsField
						goals={draft.goals}
						// The goals are the objectives now: the old plain text must not come back once they are cleared.
						onChange={(goals) => change({ ...draft, goals, objectives: "" })}
					/>
				) : (
					<TextAreaField
						label={t("coach.plan.objectives")}
						value={draft.objectives}
						maxLength={4000}
						placeholder={t("coach.plan.objectivesPlaceholder")}
						onChange={(objectives) => change({ ...draft, objectives, goals: [] })}
					/>
				)}
				<PlanMaterials materials={planMaterials(draft)} legacy={draft.material} />
			</fieldset>

			{canSplit && (
				<div className="flex w-fit items-center gap-3 text-sm font-medium text-on-surface">
					<ToggleSwitch
						checked={draft.splitGoalkeepers}
						onChange={(splitGoalkeepers) => change({ ...draft, splitGoalkeepers })}
						disabled={readOnly}
						aria-label={t("coach.plan.splitGoalkeepers")}
					/>
					<span aria-hidden="true">{t("coach.plan.splitGoalkeepers")}</span>
				</div>
			)}

			<DndContext sensors={dragSensors} onDragEnd={onDragEnd}>
				{UT_PARTS.map((part) => (
					<section key={part} aria-label={t(`coach.library.part.${part}`)} className="space-y-3">
						<h3 className="text-base font-semibold text-on-surface">
							{t(`coach.library.part.${part}`)}
							<span className="ml-2 text-sm font-normal text-text-light">
								{t("coach.plan.partTotal", { minutes: minutesText(partMinutes(draft, part)) })}
							</span>
						</h3>
						<div className={lanes.length > 1 ? "grid grid-cols-1 gap-4 lg:grid-cols-2" : ""}>
							{lanes.map((lane) => {
								const exercises = laneExercises(
									draft.exercises,
									part,
									lane,
									draft.splitGoalkeepers,
								);
								return (
									<PlanLane
										key={lane}
										part={part}
										lane={lane}
										title={lanes.length > 1 ? t(`coach.plan.lanes.${lane}`) : undefined}
										minutes={laneMinutes(draft, part, lane)}
										empty={exercises.length === 0}
										onAddFromLibrary={() => setDialog({ kind: "library", part, lane })}
										onAddNew={() => setDialog({ kind: "exercise", exercise: null, part, lane })}
									>
										{exercises.map((exercise) => (
											<PlanExerciseCard
												key={exercise.key}
												exercise={exercise}
												volume={
													rows.get(exercise.key) ?? { key: exercise.key, minutes: 0, cumulative: 0 }
												}
												canMoveUp={canMove(draft, exercise.key, -1)}
												canMoveDown={canMove(draft, exercise.key, 1)}
												onEdit={() => setDialog({ kind: "exercise", exercise, part, lane })}
												onMove={(direction) => change(moveExercise(draft, exercise.key, direction))}
												onRemove={() => change(removeExercise(draft, exercise.key))}
												ableText={ableText(exercise.content.details?.controlChaos)}
												onToggleNotDone={
													tagged ? () => change(toggleNotDone(draft, exercise.key)) : undefined
												}
											/>
										))}
									</PlanLane>
								);
							})}
						</div>
					</section>
				))}
			</DndContext>

			{tagged && (
				<div className="grid grid-cols-1 gap-4 lg:grid-cols-2">
					<UtContextPanel teamId={teamId} day={start.date} events={calendar?.events ?? []} />
					<UtAfterPanel
						eventId={eventId}
						actualMinutes={draft.actualMinutes}
						onChange={(actualMinutes) => change({ ...draft, actualMinutes })}
					/>
				</div>
			)}

			<TextAreaField
				disabled={readOnly}
				label={t("coach.plan.observations")}
				value={draft.observations}
				rows={4}
				maxLength={4000}
				placeholder={t("coach.plan.observationsPlaceholder")}
				onChange={(observations) => change({ ...draft, observations })}
			/>

			<div className="flex flex-wrap gap-2">
				{!readOnly && (
					<>
						<Button variant="outline" onClick={() => setDialog({ kind: "base" })}>
							{t("coach.plan.base.open")}
						</Button>
						<Button
							variant="outline"
							disabled={draft.exercises.length === 0}
							onClick={() => setDialog({ kind: "saveTemplate" })}
						>
							{t("coach.plan.saveTemplate")}
						</Button>
					</>
				)}
				<Button
					variant="outline"
					onClick={() => void download()}
					loading={downloading}
					loadingText={t("coach.print.making")}
					disabled={downloading || !calendar}
				>
					{t("common.download")}
				</Button>
				{exists && !readOnly && (
					<Button variant="danger" onClick={() => setDialog({ kind: "delete" })}>
						{t("coach.plan.delete")}
					</Button>
				)}
			</div>

			{!readOnly && (
				<div
					data-bottom-bar
					className="sticky bottom-16 z-10 -mx-4 flex flex-wrap items-center justify-between gap-3 border-t border-border bg-surface/95 px-4 py-3 backdrop-blur md:bottom-0"
				>
					<p role="status" className="text-sm text-text-light">
						{status}
					</p>
					<Button
						onClick={save}
						loading={saving}
						loadingText={t("common.saving")}
						disabled={saving || !dirty}
					>
						{t("coach.plan.save")}
					</Button>
				</div>
			)}

			{dialog?.kind === "exercise" && (
				<PlanExerciseDialog
					key={dialog.exercise?.key ?? "new"}
					exercise={dialog.exercise}
					adding={dialog.adding}
					defaultPart={dialog.part}
					defaultGoalkeeper={dialog.lane === "goalkeeper"}
					sport={sport}
					upload={uploadDiagram}
					createInLibrary={createInLibrary}
					updateInLibrary={updateInLibrary}
					onClose={closeDialog}
					onSave={(exercise) => {
						change(
							dialog.exercise && !dialog.adding
								? replaceExercise(draft, exercise)
								: addExercise(draft, exercise),
						);
						closeDialog();
					}}
				/>
			)}
			{dialog?.kind === "library" && (
				<LibraryPicker
					search={searchLibrary}
					futsal={sport === FUTSAL}
					initialFilters={sport === FUTSAL ? { goalkeeper: dialog.lane === "goalkeeper" } : {}}
					onPick={(exercise) => void pickFromLibrary(exercise.id, dialog.part, dialog.lane)}
					onClose={closeDialog}
				/>
			)}
			{dialog?.kind === "base" && (
				<PlanBaseDialog
					teamId={teamId}
					eventId={eventId}
					loadTeams={loadSourceTeams}
					loadTrainings={loadTrainings}
					onUseTraining={(sourceTeamId, training) =>
						startFrom(fetchPlanBase(teamId, sourceTeamId, training.eventId))
					}
					loadTemplates={loadTemplates}
					canDeleteTemplate={(template) => template.authorId === profile?.id}
					onUseTemplate={(template) => startFrom(fetchTemplate(template.id))}
					onDeleteTemplate={(template) => deleteTemplate(template.id)}
					onClose={closeDialog}
				/>
			)}
			{dialog?.kind === "saveTemplate" && (
				<SaveTemplateDialog
					onClose={closeDialog}
					onSave={async (name) => {
						await createTemplate({ ...toTemplateInput(draft, name), sport });
						closeDialog();
					}}
				/>
			)}
			<ConfirmDialog
				open={dialog?.kind === "delete"}
				title={t("coach.plan.deleteTitle")}
				message={t("coach.plan.deleteBody")}
				confirmLabel={t("coach.plan.delete")}
				onConfirm={remove}
				onCancel={closeDialog}
			/>

			{dialog?.kind === "when" && (
				<EventDialog
					event={event}
					defaults={{ date: start.date, location: event.location }}
					eventTypes={["TRAINING"]}
					liveGame={features.liveGame}
					setScores={features.setScores}
					onSave={async (input) => {
						await updateEvent(teamId, event.id, input);
						closeDialog();
						reloadCalendar();
					}}
					onDelete={async (scope) => {
						await deleteEvent(teamId, event.id, scope);
						// The page's training is gone: back where the coach came from, else to the UTs.
						if (location.key === "default") navigate("../ut");
						else navigate(-1);
					}}
					onClose={closeDialog}
				/>
			)}
		</div>
	);
}
