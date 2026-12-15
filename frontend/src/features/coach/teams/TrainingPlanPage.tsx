import { useCallback, useEffect, useState } from "react";
import { Link, useLocation, useNavigate, useParams } from "react-router";
import { deleteEvent, updateEvent } from "@/api/coachCalendar";
import {
	createExercise,
	fetchExercise,
	fetchExercises,
	UT_PARTS,
	updateExercise,
	uploadDiagram,
} from "@/api/coachLibrary";
import { fetchPhysicalOverview, type PhysicalAthlete } from "@/api/coachPhysical";
import {
	createTemplate,
	deletePlan,
	deleteTemplate,
	fetchPlan,
	fetchTemplate,
	fetchTemplates,
	savePlan,
	type TemplateSummary,
} from "@/api/coachPlans";
import { TextAreaField } from "@/components/form/TextAreaField";
import { Alert, Button, ConfirmDialog, Icon, LoadingState } from "@/components/ui";
import { t } from "@/i18n";
import { FUTSAL } from "@/utils/sportRules";
import { lisbonParts } from "../calendar/calendarDates";
import { dayTitle } from "../components/CalendarAgenda";
import { EventDialog } from "../components/EventDialog";
import { LibraryPicker } from "../components/LibraryPicker";
import { PlanExerciseCard } from "../components/PlanExerciseCard";
import { PlanExerciseDialog } from "../components/PlanExerciseDialog";
import { PlanMaterials } from "../components/PlanMaterials";
import { PlanVolumeSummary } from "../components/PlanVolumeSummary";
import { SaveTemplateDialog } from "../components/SaveTemplateDialog";
import { TemplatePicker } from "../components/TemplatePicker";
import { TrainingTabs } from "../components/TrainingTabs";
import { UtAfterPanel } from "../components/UtAfterPanel";
import { UtContextPanel } from "../components/UtContextPanel";
import { UtGoalsField } from "../components/UtGoalsField";
import { UtLoadPanel } from "../components/UtLoadPanel";
import { useTeamCalendar } from "../hooks/useTeamCalendar";
import { ableCount } from "../physical/rtp";
import { matchDayLabel } from "../plan/matchDay";
import { seasonLabel } from "../plan/seasonPlan";
import {
	addExercise,
	type DraftExercise,
	draftFromPlan,
	draftFromTemplate,
	emptyDraft,
	fitAgainst,
	fromLibrary,
	isDirty,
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
			/** A library exercise not yet in the plan. */
			adding?: boolean;
	  }
	| { kind: "library"; part: (typeof UT_PARTS)[number] }
	| { kind: "templates" }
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

	// The team's own sport's library and templates only.
	const searchLibrary = useCallback(
		(filters: Parameters<typeof fetchExercises>[0]) => fetchExercises({ ...filters, sport }),
		[sport],
	);
	const loadTemplates = useCallback(() => fetchTemplates(sport), [sport]);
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
	const pickFromLibrary = async (id: string, part: (typeof UT_PARTS)[number]) => {
		setDialog(null);
		try {
			const copy = fromLibrary(await fetchExercise(id));
			const exercise = { ...copy, content: { ...copy.content, part } };
			setDialog({ kind: "exercise", exercise, part, adding: true });
		} catch (err) {
			setError(err instanceof Error ? err.message : t("coach.plan.picker.errorLoad"));
		}
	};

	const applyTemplate = async (template: TemplateSummary) => {
		change(draftFromTemplate(await fetchTemplate(template.id)));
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
			<Link
				to="../planos"
				className="inline-flex min-h-11 items-center gap-1 text-sm text-text-light transition hover:text-primary"
			>
				<Icon name="arrow_back" size={18} />
				{t("coach.plan.back")}
			</Link>

			<header>
				<h2 className="text-lg font-semibold text-on-surface">
					{t("coach.plan.title")}
					{event.utNumber != null &&
						` · ${t("coach.calendar.utLabel", { number: String(event.utNumber) })}`}
				</h2>
				<button
					type="button"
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
					<Icon name="edit" size={16} />
					<span className="sr-only">{t("coach.plan.changeWhen")}</span>
				</button>
			</header>

			<TrainingTabs eventId={eventId} />

			{error && <Alert>{error}</Alert>}

			<PlanVolumeSummary fit={fitAgainst(draft, sessionMinutes)} />

			<div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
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
			</div>

			{UT_PARTS.map((part) => {
				const exercises = draft.exercises.filter((e) => e.content.part === part);
				return (
					<section key={part} aria-label={t(`coach.library.part.${part}`)} className="space-y-3">
						<div className="flex flex-wrap items-center justify-between gap-2">
							<h3 className="text-base font-semibold text-on-surface">
								{t(`coach.library.part.${part}`)}
								<span className="ml-2 text-sm font-normal text-text-light">
									{t("coach.plan.partTotal", { minutes: String(partMinutes(draft, part)) })}
								</span>
							</h3>
							<div className="flex flex-wrap gap-2">
								<Button
									size="sm"
									variant="outline"
									onClick={() => setDialog({ kind: "library", part })}
								>
									{t("coach.plan.addFromLibrary")}
								</Button>
								<Button
									size="sm"
									variant="outline"
									onClick={() => setDialog({ kind: "exercise", exercise: null, part })}
								>
									{t("coach.plan.addNew")}
								</Button>
							</div>
						</div>
						{exercises.length === 0 && (
							<p className="rounded-lg border border-dashed border-border px-3 py-4 text-center text-sm text-text-light">
								{t("coach.plan.emptyPart")}
							</p>
						)}
						<ul className="space-y-2">
							{exercises.map((exercise, index) => (
								<PlanExerciseCard
									key={exercise.key}
									exercise={exercise}
									volume={
										rows.get(exercise.key) ?? { key: exercise.key, minutes: 0, cumulative: 0 }
									}
									canMoveUp={index > 0}
									canMoveDown={index < exercises.length - 1}
									onEdit={() => setDialog({ kind: "exercise", exercise, part })}
									onMove={(direction) => change(moveExercise(draft, exercise.key, direction))}
									onRemove={() => change(removeExercise(draft, exercise.key))}
									ableText={ableText(exercise.content.details?.controlChaos)}
									onToggleNotDone={
										tagged ? () => change(toggleNotDone(draft, exercise.key)) : undefined
									}
								/>
							))}
						</ul>
					</section>
				);
			})}

			{tagged && (
				<div className="grid grid-cols-1 gap-4 lg:grid-cols-3">
					<UtContextPanel teamId={teamId} day={start.date} events={calendar?.events ?? []} />
					<UtLoadPanel
						rpe={draft.plannedRpe}
						minutes={draft.plannedMinutes || String(sessionMinutes)}
						emphasis={draft.physicalEmphasis}
						onChange={({ rpe, minutes, emphasis }) =>
							change({
								...draft,
								plannedRpe: rpe ?? draft.plannedRpe,
								plannedMinutes: minutes ?? (draft.plannedMinutes || String(sessionMinutes)),
								physicalEmphasis: emphasis ?? draft.physicalEmphasis,
							})
						}
					/>
					<UtAfterPanel
						eventId={eventId}
						actualMinutes={draft.actualMinutes}
						prevention={draft.prevention}
						futsalPrevention={sport === FUTSAL}
						review={draft.review}
						onChange={({ actualMinutes, prevention, review }) =>
							change({
								...draft,
								actualMinutes: actualMinutes ?? draft.actualMinutes,
								prevention: prevention ?? draft.prevention,
								review: review ?? draft.review,
							})
						}
					/>
				</div>
			)}

			<TextAreaField
				label={t("coach.plan.observations")}
				value={draft.observations}
				rows={4}
				maxLength={4000}
				placeholder={t("coach.plan.observationsPlaceholder")}
				onChange={(observations) => change({ ...draft, observations })}
			/>

			<div className="flex flex-wrap gap-2">
				<Button variant="outline" onClick={() => setDialog({ kind: "templates" })}>
					{t("coach.plan.useTemplate")}
				</Button>
				<Button
					variant="outline"
					disabled={draft.exercises.length === 0}
					onClick={() => setDialog({ kind: "saveTemplate" })}
				>
					{t("coach.plan.saveTemplate")}
				</Button>
				<Button
					variant="outline"
					onClick={() => void download()}
					loading={downloading}
					loadingText={t("coach.print.making")}
					disabled={downloading || !calendar}
				>
					{t("common.download")}
				</Button>
				{exists && (
					<Button variant="danger" onClick={() => setDialog({ kind: "delete" })}>
						{t("coach.plan.delete")}
					</Button>
				)}
			</div>

			<div className="sticky bottom-16 z-10 -mx-4 flex flex-wrap items-center justify-between gap-3 border-t border-border bg-surface/95 px-4 py-3 backdrop-blur md:bottom-0">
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

			{dialog?.kind === "exercise" && (
				<PlanExerciseDialog
					key={dialog.exercise?.key ?? "new"}
					exercise={dialog.exercise}
					adding={dialog.adding}
					defaultPart={dialog.part}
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
					onPick={(exercise) => void pickFromLibrary(exercise.id, dialog.part)}
					onClose={closeDialog}
				/>
			)}
			{dialog?.kind === "templates" && (
				<TemplatePicker
					load={loadTemplates}
					canDelete={(template) => template.authorId === profile?.id}
					onUse={applyTemplate}
					onDelete={(template) => deleteTemplate(template.id)}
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
					onDelete={async () => {
						await deleteEvent(teamId, event.id);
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
