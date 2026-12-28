import {
	DndContext,
	type DragEndEvent,
	PointerSensor,
	TouchSensor,
	useSensor,
	useSensors,
} from "@dnd-kit/core";
import { useCallback, useEffect, useLayoutEffect, useRef, useState } from "react";
import { useLocation, useNavigate, useParams, useSearchParams } from "react-router";
import { deleteEvent, updateEvent } from "@/api/coachCalendar";
import { fetchExercise, fetchExercises, UT_PARTS, type UtPart } from "@/api/coachLibrary";
import { fetchPhysicalOverview, type PhysicalAthlete } from "@/api/coachPhysical";
import { deletePlan, fetchPlan, savePlan } from "@/api/coachPlans";
import { TextAreaField } from "@/components/form/TextAreaField";
import { Alert, Button, ConfirmDialog, Icon, LoadingState, ToggleSwitch } from "@/components/ui";
import { useReadOnly } from "@/contexts/ReadOnlyContext";
import { useAutosave } from "@/hooks/useAutosave";
import { t } from "@/i18n";
import { minutesText } from "@/utils/duration";
import { FUTSAL } from "@/utils/sportRules";
import { lisbonParts } from "../calendar/calendarDates";
import { AutosaveBar } from "../components/AutosaveBar";
import { dayTitle } from "../components/CalendarAgenda";
import { EventDialog } from "../components/EventDialog";
import { HistoryBackLink } from "../components/HistoryBackLink";
import { LibraryPicker } from "../components/LibraryPicker";
import { PlanExerciseCard } from "../components/PlanExerciseCard";
import { PlanExerciseEditor } from "../components/PlanExerciseEditor";
import { PlanLane } from "../components/PlanLane";
import { PlanMaterials } from "../components/PlanMaterials";
import { PlanVolumeSummary } from "../components/PlanVolumeSummary";
import { TrainingTabs } from "../components/TrainingTabs";
import { UtAfterPanel } from "../components/UtAfterPanel";
import { UtContextPanel } from "../components/UtContextPanel";
import { UtGoalsField } from "../components/UtGoalsField";
import { useTeamCalendar } from "../hooks/useTeamCalendar";
import { ableCount } from "../physical/rtp";
import { matchDayLabel } from "../plan/matchDay";
import { planSavesSettled, trackPlanSave } from "../plan/planSaves";
import { seasonLabel } from "../plan/seasonPlan";
import {
	addExercise,
	canMove,
	type DraftExercise,
	draftFromPlan,
	dropInPart,
	dropOnExercise,
	emptyDraft,
	fitAgainst,
	fromLibrary,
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
	samePlan,
	toggleNotDone,
	toSaveInput,
	volumes,
} from "../plan/utPlan";
import { a4Assets, imageAsPng } from "../print/a4Assets";
import { downloadPdf } from "../print/a4Output";
import { pdfSheet } from "../print/pdfSheet";
import { sessionSheet } from "../print/sessionSheet";
import { useReferencial } from "../referencial/useReferencial";
import { useTeamContext, useTeamFeatures } from "./TeamContext";

const MS_PER_MINUTE = 60_000;

/** In the address while an exercise is open, so the browser's back returns to the plan. */
const EXERCISE = "exercicio";

/** The exercise open on its own page, over the plan. */
interface OpenExercise {
	exercise: DraftExercise | null;
	part: UtPart;
	lane: Lane;
	/** A library exercise not yet in the plan. */
	adding?: boolean;
}

type Dialog = { kind: "library"; part: UtPart; lane: Lane } | { kind: "delete" } | { kind: "when" };

/** The plan of the training in the address; another training starts its own page. */
export function TrainingPlanPage() {
	const { eventId = "" } = useParams<{ eventId: string }>();
	return <TrainingPlan key={eventId} eventId={eventId} />;
}

/**
 * The plan of one training: objectives, material, exercises in three parts, and the notes after.
 * Every change is saved by itself.
 */
function TrainingPlan({ eventId }: { readonly eventId: string }) {
	const navigate = useNavigate();
	const location = useLocation();
	const { teamId, teamName, sport } = useTeamContext();
	const features = useTeamFeatures();
	const tagged = features.tagging;
	const {
		calendar,
		loading: calendarLoading,
		error: calendarError,
		reload: reloadCalendar,
	} = useTeamCalendar(teamId);
	const [loaded, setLoaded] = useState(false);
	const version = useRef<number | null>(null);
	const [exists, setExists] = useState(false);
	const [draft, setDraft] = useState<PlanDraft>(emptyDraft());
	const [loadError, setLoadError] = useState<string | null>(null);
	const [error, setError] = useState<string | null>(null);
	const [downloading, setDownloading] = useState(false);
	const [dialog, setDialog] = useState<Dialog | null>(null);
	const [params] = useSearchParams();
	const [opened, setOpened] = useState<OpenExercise | null>(null);
	const onExercise = params.has(EXERCISE) && opened !== null;
	/** Where the plan was scrolled to when the exercise opened. */
	const scrolled = useRef<number | null>(null);
	useLayoutEffect(() => {
		if (onExercise || scrolled.current == null) return;
		window.scrollTo(0, scrolled.current);
		scrolled.current = null;
	}, [onExercise]);
	// Once the coach leaves it, going forward in the browser does not open it again.
	const inAddress = params.has(EXERCISE);
	useEffect(() => {
		if (inAddress) return () => setOpened(null);
	}, [inAddress]);
	const openExercise = (exercise: OpenExercise) => {
		scrolled.current = window.scrollY;
		setOpened(exercise);
		navigate(`?${EXERCISE}`);
	};
	const closeExercise = () => navigate(-1);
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

	const autosave = useAutosave({
		value: loaded ? draft : null,
		same: samePlan,
		enabled: !readOnly,
		onRun: trackPlanSave,
		save: async (next: PlanDraft) => {
			const plan = await savePlan(teamId, eventId, toSaveInput(next, version.current));
			version.current = plan.version;
			setExists(true);
		},
	});
	const { reset } = autosave;

	const load = useCallback(
		async (isCurrent: () => boolean) => {
			try {
				await planSavesSettled();
				const plan = await fetchPlan(teamId, eventId);
				if (!isCurrent()) return;
				const next = draftFromPlan(plan);
				version.current = plan.version;
				setDraft(next);
				setLoaded(true);
				setExists(plan.exists);
				reset(next);
			} catch (err) {
				if (isCurrent())
					setLoadError(err instanceof Error ? err.message : t("coach.plan.errorLoad"));
			}
		},
		[teamId, eventId, reset],
	);
	useEffect(() => {
		let current = true;
		void load(() => current);
		return () => {
			current = false;
		};
	}, [load]);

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
		if (next !== draft) setDraft(next);
	};

	// The team's own sport's library only.
	const searchLibrary = useCallback(
		(filters: Parameters<typeof fetchExercises>[0]) => fetchExercises({ ...filters, sport }),
		[sport],
	);
	const event = calendar?.events.find((e) => e.id === eventId && e.type === "TRAINING");
	if (calendarLoading || (!loaded && !loadError)) {
		return <LoadingState />;
	}
	const failure = calendarError ?? loadError;
	if (failure || !event || !loaded) return <Alert>{failure ?? t("coach.plan.notTraining")}</Alert>;

	const start = lisbonParts(event.startsAt);
	const end = lisbonParts(event.endsAt);
	const sessionMinutes = Math.round(
		(new Date(event.endsAt).getTime() - new Date(event.startsAt).getTime()) / MS_PER_MINUTE,
	);
	const rows = new Map(volumes(draft).map((row) => [row.key, row]));

	const remove = async () => {
		setDialog(null);
		await autosave.pause();
		try {
			await deletePlan(teamId, eventId);
			const blank = emptyDraft();
			version.current = null;
			setDraft(blank);
			setExists(false);
			reset(blank);
		} catch (err) {
			void autosave.resume();
			setError(err instanceof Error ? err.message : t("coach.plan.errorDelete"));
		}
	};

	/** Opens the picked exercise so its part and load in this training can be said. */
	const pickFromLibrary = async (id: string, part: UtPart, lane: Lane) => {
		setDialog(null);
		try {
			const copy = fromLibrary(await fetchExercise(id));
			const exercise = { ...copy, content: { ...copy.content, part } };
			openExercise({ exercise, part, lane, adding: true });
		} catch (err) {
			setError(err instanceof Error ? err.message : t("coach.plan.picker.errorLoad"));
		}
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

	if (onExercise) {
		const { exercise, part, lane, adding } = opened;
		return (
			<PlanExerciseEditor
				key={exercise?.key ?? "new"}
				exercise={exercise}
				adding={adding}
				part={part}
				goalkeeper={lane === "goalkeeper"}
				sport={sport}
				onBack={closeExercise}
				onSave={(saved) => {
					setDraft(exercise && !adding ? replaceExercise(draft, saved) : addExercise(draft, saved));
					closeExercise();
				}}
			/>
		);
	}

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
						onChange={(goals) => setDraft({ ...draft, goals, objectives: "" })}
					/>
				) : (
					<TextAreaField
						label={t("coach.plan.objectives")}
						value={draft.objectives}
						maxLength={4000}
						placeholder={t("coach.plan.objectivesPlaceholder")}
						onChange={(objectives) => setDraft({ ...draft, objectives, goals: [] })}
					/>
				)}
				<PlanMaterials materials={planMaterials(draft)} legacy={draft.material} />
			</fieldset>

			{canSplit && (
				<div className="flex w-fit items-center gap-3 text-sm font-medium text-on-surface">
					<ToggleSwitch
						checked={draft.splitGoalkeepers}
						onChange={(splitGoalkeepers) => setDraft({ ...draft, splitGoalkeepers })}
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
										onAddNew={() => openExercise({ exercise: null, part, lane })}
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
												onEdit={() => openExercise({ exercise, part, lane })}
												onMove={(direction) =>
													setDraft(moveExercise(draft, exercise.key, direction))
												}
												onRemove={() => setDraft(removeExercise(draft, exercise.key))}
												ableText={ableText(exercise.content.details?.controlChaos)}
												onToggleNotDone={
													tagged ? () => setDraft(toggleNotDone(draft, exercise.key)) : undefined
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
						onChange={(actualMinutes) => setDraft({ ...draft, actualMinutes })}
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
				onChange={(observations) => setDraft({ ...draft, observations })}
			/>

			<div className="flex flex-wrap gap-2">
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
				<AutosaveBar
					status={autosave.status}
					stored={exists}
					reason={autosave.error instanceof Error ? autosave.error.message : null}
					onRetry={() => void autosave.flush()}
					onReload={() => void load(() => true)}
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
