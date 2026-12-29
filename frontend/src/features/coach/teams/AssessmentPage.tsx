import { useCallback, useEffect, useState } from "react";
import { Link, useNavigate, useParams } from "react-router";
import {
	type Assessment,
	type AssessmentProtocol,
	type AssessmentSummary,
	createAssessment,
	createMetric,
	deleteAssessment,
	fetchAssessment,
	fetchAssessments,
	fetchMetrics,
	fetchPhysicalOverview,
	type Metric,
	type PhysicalAthlete,
	type TestWindow,
	updateAssessment,
	updateMetric,
} from "@/api/coachPhysical";
import { Field } from "@/components/form/Field";
import { SelectField } from "@/components/form/SelectField";
import { Alert, Button, ConfirmDialog, Icon, LoadingState } from "@/components/ui";
import { useReadOnly } from "@/contexts/ReadOnlyContext";
import { t } from "@/i18n";
import { formatDate, todayIso } from "@/utils/dateUtils";
import { downloadBlob } from "@/utils/pdfUtils";
import { seasonOfDate } from "@/utils/seasonBounds";
import { lisbonParts } from "../calendar/calendarDates";
import { AssessmentGrid } from "../components/AssessmentGrid";
import { MetricChooser } from "../components/MetricChooser";
import { MetricDialog } from "../components/MetricDialog";
import { TestInfoPanel } from "../components/TestInfoPanel";
import {
	cleanProtocol,
	clockOnly,
	goalkeeperOnly,
	offeredMetrics,
	TEST_WINDOWS,
	windowLabel,
} from "../physical/fitness";
import { gridFromValues, type ResultGrid, valuesFromGrid } from "../physical/physical";
import { a4Assets } from "../print/a4Assets";
import { assessmentSheet } from "../print/assessmentSheet";
import { pdfSheet } from "../print/pdfSheet";
import { useTeamContext, useTeamFeatures } from "./TeamContext";

/** One testing session: a date, the tests recorded, and a result per athlete and test. */
export function AssessmentPage() {
	const { teamId, teamName } = useTeamContext();
	const features = useTeamFeatures();
	const { assessmentId = "nova" } = useParams<{ assessmentId: string }>();
	const isNew = assessmentId === "nova";
	const navigate = useNavigate();
	const [metrics, setMetrics] = useState<Metric[]>([]);
	const [athletes, setAthletes] = useState<PhysicalAthlete[]>([]);
	const [saved, setSaved] = useState<Assessment | null>(null);
	const [loading, setLoading] = useState(true);
	const [loadError, setLoadError] = useState<string | null>(null);
	const [date, setDate] = useState(todayIso());
	const [title, setTitle] = useState("");
	const [window, setWindow] = useState<TestWindow | null>(null);
	const [retestOf, setRetestOf] = useState<string | null>(null);
	// Only the hour is asked; what older sessions wrote about how they were run is sent back as it was.
	const [protocol, setProtocol] = useState<AssessmentProtocol>(() =>
		isNew ? { timeOfDay: lisbonParts(new Date().toISOString()).time } : {},
	);
	const [earlier, setEarlier] = useState<AssessmentSummary[]>([]);
	const [selected, setSelected] = useState<string[]>([]);
	const [grid, setGrid] = useState<ResultGrid>({});
	const [saving, setSaving] = useState(false);
	const [downloading, setDownloading] = useState(false);
	const [justSaved, setJustSaved] = useState(false);
	const [dirty, setDirty] = useState(false);
	const [error, setError] = useState<string | null>(null);
	const [addingMetric, setAddingMetric] = useState(false);
	const [explained, setExplained] = useState<Metric | null>(null);
	const [editingMetric, setEditingMetric] = useState<Metric | null>(null);
	const [confirmingDelete, setConfirmingDelete] = useState(false);
	// Read-only: the session shows as it was recorded, every control off.
	const readOnly = useReadOnly();

	const apply = useCallback((assessment: Assessment) => {
		setSaved(assessment);
		setDate(assessment.assessedOn);
		setTitle(assessment.title ?? "");
		setWindow(assessment.window);
		setRetestOf(assessment.retestOf);
		setProtocol(assessment.protocol ?? {});
		const notApplicable = assessment.notApplicable ?? [];
		setGrid(gridFromValues(assessment.values, notApplicable));
		setSelected([
			...new Set([...assessment.values, ...notApplicable].map((cell) => cell.metricId)),
		]);
		setDirty(false);
	}, []);

	useEffect(() => {
		let current = true;
		setLoading(true);
		Promise.all([
			fetchMetrics(),
			fetchPhysicalOverview(teamId),
			isNew ? Promise.resolve(null) : fetchAssessment(teamId, assessmentId),
			fetchAssessments(teamId),
		])
			.then(([allMetrics, overview, assessment, sessions]) => {
				if (!current) return;
				setMetrics(allMetrics);
				setAthletes(overview);
				setEarlier(sessions.filter((s) => s.id !== assessmentId && s.retestOf == null));
				if (assessment) apply(assessment);
			})
			.catch((err) => {
				if (current) {
					setLoadError(
						err instanceof Error ? err.message : t("coach.physical.assessment.errorLoad"),
					);
				}
			})
			.finally(() => {
				if (current) setLoading(false);
			});
		return () => {
			current = false;
		};
	}, [teamId, assessmentId, isNew, apply]);

	if (loading) return <LoadingState />;
	if (loadError) return <Alert>{loadError}</Alert>;

	const shown = metrics.filter((m) => selected.includes(m.id));
	const { values, notApplicable, invalid } = valuesFromGrid(
		Object.fromEntries(
			Object.entries(grid).filter(([key]) => selected.includes(key.split("|")[1] ?? "")),
		),
	);
	// Without a goalkeeper in the squad nobody could fill in those tests, and nothing would say why.
	const noGoalkeeper =
		features.showPositions &&
		shown.some(goalkeeperOnly) &&
		!athletes.some((a) => a.position === "GR");
	const touch = () => {
		setDirty(true);
		setJustSaved(false);
	};

	const save = async () => {
		if (invalid > 0) return setError(t("coach.physical.assessment.invalid"));
		setSaving(true);
		setError(null);
		try {
			const input = {
				assessedOn: date,
				title: title.trim() || null,
				window,
				retestOf,
				protocol: cleanProtocol(protocol),
				values,
				notApplicable,
			};
			const result = isNew
				? await createAssessment(teamId, input)
				: await updateAssessment(teamId, assessmentId, { ...input, version: saved?.version });
			apply(result);
			setJustSaved(true);
			if (isNew) {
				navigate(`/treinador/equipas/${teamId}/fisico/avaliacoes/${result.id}`, { replace: true });
			}
		} catch (err) {
			setError(err instanceof Error ? err.message : t("coach.physical.assessment.errorSave"));
		} finally {
			setSaving(false);
		}
	};

	const download = async () => {
		setDownloading(true);
		setError(null);
		try {
			const sheet = await pdfSheet(true, await a4Assets());
			assessmentSheet(sheet, {
				team: teamName,
				season: seasonOfDate(date),
				title: title.trim() || t("coach.physical.assessment.editTitle"),
				date: formatDate(date),
				athletes,
				metrics: shown,
				grid,
			});
			downloadBlob(sheet.blob(), `avaliacao-${date}.pdf`);
		} catch (err) {
			setError(err instanceof Error ? err.message : t("coach.print.error"));
		} finally {
			setDownloading(false);
		}
	};

	const remove = async () => {
		setConfirmingDelete(false);
		try {
			await deleteAssessment(teamId, assessmentId);
			navigate(`/treinador/equipas/${teamId}/plantel`);
		} catch (err) {
			setError(err instanceof Error ? err.message : t("coach.physical.assessment.errorDelete"));
		}
	};

	let status = "";
	if (dirty) status = t("coach.physical.assessment.unsaved");
	else if (justSaved) status = t("coach.physical.assessment.saved");

	return (
		<div className="space-y-5">
			<Link
				to={`/treinador/equipas/${teamId}/plantel`}
				className="inline-flex min-h-11 items-center gap-1 text-sm text-text-light transition hover:text-primary"
			>
				<Icon name="arrow_back" size={18} />
				{t("coach.physical.assessment.back")}
			</Link>

			<h2 className="text-lg font-semibold text-on-surface">
				{isNew ? t("coach.physical.assessment.newTitle") : t("coach.physical.assessment.editTitle")}
			</h2>

			{error && <Alert>{error}</Alert>}

			<fieldset disabled={readOnly} className="min-w-0 space-y-5">
				<div className="grid grid-cols-2 gap-4 sm:grid-cols-[1fr_1fr_2fr]">
					<Field
						label={t("coach.physical.assessment.date")}
						type="date"
						value={date}
						required
						onChange={(v) => {
							setDate(v);
							touch();
						}}
					/>
					<Field
						label={t("coach.physical.assessment.time")}
						type="time"
						value={clockOnly(protocol.timeOfDay)}
						onChange={(v) => {
							setProtocol((now) => ({ ...now, timeOfDay: v }));
							touch();
						}}
					/>
					<div className="col-span-2 sm:col-span-1">
						<Field
							label={t("coach.physical.assessment.titleField")}
							value={title}
							maxLength={120}
							placeholder={t("coach.physical.assessment.titlePlaceholder")}
							onChange={(v) => {
								setTitle(v);
								touch();
							}}
						/>
					</div>
				</div>

				<div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
					<SelectField
						label={t("coach.physical.window.label")}
						value={window ?? ""}
						nullable
						nullLabel={t("coach.physical.window.none")}
						options={TEST_WINDOWS.map((w) => ({ value: w, label: windowLabel(w) }))}
						onChange={(value) => {
							setWindow(value ? (value as TestWindow) : null);
							touch();
						}}
					/>
					<SelectField
						label={t("coach.physical.assessment.retestOf")}
						value={retestOf ?? ""}
						nullable
						nullLabel={t("coach.physical.assessment.notRetest")}
						options={earlier.map((s) => ({
							value: s.id,
							label: s.title ?? formatDate(s.assessedOn),
						}))}
						onChange={(value) => {
							setRetestOf(value || null);
							touch();
						}}
					/>
				</div>
				<p className="text-xs text-text-light">
					{t("coach.physical.assessment.timing")} {t("coach.physical.assessment.retestHint")}
				</p>

				<MetricChooser
					metrics={offeredMetrics(metrics, features, selected)}
					battery={features.fitnessTests.length > 0 ? features.fitnessTests : undefined}
					selectedIds={selected}
					onToggle={(id) => {
						setSelected((list) =>
							list.includes(id) ? list.filter((x) => x !== id) : [...list, id],
						);
						touch();
					}}
					onExplain={setExplained}
					onAdd={() => setAddingMetric(true)}
				/>

				{shown.length === 0 ? (
					<p className="rounded-lg border border-dashed border-border px-3 py-6 text-center text-sm text-text-light">
						{t("coach.physical.assessment.noMetrics")}
					</p>
				) : (
					<>
						<AssessmentGrid
							athletes={athletes}
							metrics={shown}
							grid={grid}
							positions={features.showPositions}
							onChange={(key, text) => {
								setGrid((g) => ({ ...g, [key]: text }));
								touch();
							}}
						/>
						<p className="text-sm text-text-light">
							{t("coach.physical.assessment.decimals")}{" "}
							{t("coach.physical.assessment.notApplicableNote")}
						</p>
						{noGoalkeeper && (
							<Alert tone="info">
								{t("coach.physical.assessment.noGoalkeeper")}{" "}
								<Link to={`/treinador/equipas/${teamId}/plantel`} className="underline">
									{t("coach.physical.assessment.noGoalkeeperLink")}
								</Link>
							</Alert>
						)}
					</>
				)}
			</fieldset>

			<div className="flex flex-wrap gap-2">
				{shown.length > 0 && (
					<Button
						variant="outline"
						onClick={() => void download()}
						loading={downloading}
						loadingText={t("coach.print.making")}
						disabled={downloading}
					>
						{t("coach.print.download")}
					</Button>
				)}
				{!isNew && !readOnly && (
					<Button variant="danger" onClick={() => setConfirmingDelete(true)}>
						{t("coach.physical.assessment.delete")}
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
						disabled={saving || !date || (!dirty && !isNew)}
					>
						{t("coach.physical.assessment.save")}
					</Button>
				</div>
			)}

			{explained && (
				<TestInfoPanel
					metric={explained}
					birthDates={athletes.map((a) => a.birthDate)}
					on={date}
					onEdit={
						explained.editable && !readOnly
							? () => {
									setEditingMetric(explained);
									setExplained(null);
								}
							: undefined
					}
					onClose={() => setExplained(null)}
				/>
			)}
			{editingMetric && (
				<MetricDialog
					metric={editingMetric}
					onClose={() => setEditingMetric(null)}
					onSave={async (input) => {
						const changed = await updateMetric(editingMetric.id, input);
						setMetrics((list) => list.map((m) => (m.id === changed.id ? changed : m)));
						setEditingMetric(null);
					}}
				/>
			)}
			{addingMetric && (
				<MetricDialog
					onClose={() => setAddingMetric(false)}
					onSave={async (input) => {
						const created = await createMetric(input);
						setMetrics((list) => [...list, created]);
						setSelected((list) => [...list, created.id]);
						setAddingMetric(false);
						touch();
					}}
				/>
			)}
			<ConfirmDialog
				open={confirmingDelete}
				title={t("coach.physical.assessment.deleteTitle")}
				message={t("coach.physical.assessment.deleteBody")}
				confirmLabel={t("coach.physical.assessment.delete")}
				onConfirm={remove}
				onCancel={() => setConfirmingDelete(false)}
			/>
		</div>
	);
}
