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
} from "@/api/coachPhysical";
import { Field } from "@/components/form/Field";
import { SelectField } from "@/components/form/SelectField";
import { Alert, Button, ConfirmDialog } from "@/components/ui";
import { t } from "@/i18n";
import { formatDate, todayIso } from "@/utils/dateUtils";
import { AssessmentGrid } from "../components/AssessmentGrid";
import { MetricChooser } from "../components/MetricChooser";
import { MetricDialog } from "../components/MetricDialog";
import { ProtocolFields } from "../components/ProtocolFields";
import { cleanProtocol, offeredMetrics, TEST_WINDOWS, windowLabel } from "../physical/fitness";
import { gridFromValues, type ResultGrid, valuesFromGrid } from "../physical/physical";
import { useTeamContext, useTeamFeatures } from "./TeamContext";

/** One testing session: a date, the tests recorded, and a result per athlete and test. */
export function AssessmentPage() {
	const { teamId } = useTeamContext();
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
	const [protocol, setProtocol] = useState<AssessmentProtocol>({});
	const [earlier, setEarlier] = useState<AssessmentSummary[]>([]);
	const [selected, setSelected] = useState<string[]>([]);
	const [grid, setGrid] = useState<ResultGrid>({});
	const [saving, setSaving] = useState(false);
	const [justSaved, setJustSaved] = useState(false);
	const [dirty, setDirty] = useState(false);
	const [error, setError] = useState<string | null>(null);
	const [addingMetric, setAddingMetric] = useState(false);
	const [confirmingDelete, setConfirmingDelete] = useState(false);

	const apply = useCallback((assessment: Assessment) => {
		setSaved(assessment);
		setDate(assessment.assessedOn);
		setTitle(assessment.title ?? "");
		setWindow(assessment.window);
		setRetestOf(assessment.retestOf);
		setProtocol(assessment.protocol ?? {});
		setGrid(gridFromValues(assessment.values));
		setSelected([...new Set(assessment.values.map((v) => v.metricId))]);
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

	if (loading)
		return <p className="text-sm text-text-light">{t("coach.physical.assessment.loading")}</p>;
	if (loadError) return <Alert>{loadError}</Alert>;

	const eligible = athletes.filter((a) => a.consent);
	const withoutConsent = athletes.length - eligible.length;
	const shown = metrics.filter((m) => selected.includes(m.id));
	const { values, invalid } = valuesFromGrid(
		Object.fromEntries(
			Object.entries(grid).filter(([key]) => selected.includes(key.split("|")[1] ?? "")),
		),
	);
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

	const remove = async () => {
		setConfirmingDelete(false);
		try {
			await deleteAssessment(teamId, assessmentId);
			navigate(`/treinador/equipas/${teamId}/fisico`);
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
				to={`/treinador/equipas/${teamId}/fisico`}
				className="inline-flex min-h-11 items-center gap-1 text-sm text-text-light transition hover:text-primary"
			>
				<span className="material-symbols-outlined text-[18px]" aria-hidden="true">
					arrow_back
				</span>
				{t("coach.physical.assessment.back")}
			</Link>

			<h2 className="text-lg font-semibold text-on-surface">
				{isNew ? t("coach.physical.assessment.newTitle") : t("coach.physical.assessment.editTitle")}
			</h2>

			{error && <Alert>{error}</Alert>}

			<div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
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

			<ProtocolFields
				value={protocol}
				onChange={(next) => {
					setProtocol(next);
					touch();
				}}
			/>

			<MetricChooser
				metrics={offeredMetrics(metrics, features.goalkeeper, selected)}
				battery={features.fitnessTests.length > 0 ? features.fitnessTests : undefined}
				selectedIds={selected}
				onToggle={(id) => {
					setSelected((list) => (list.includes(id) ? list.filter((x) => x !== id) : [...list, id]));
					touch();
				}}
				onAdd={() => setAddingMetric(true)}
			/>

			{shown.length === 0 ? (
				<p className="rounded-lg border border-dashed border-border px-3 py-6 text-center text-sm text-text-light">
					{t("coach.physical.assessment.noMetrics")}
				</p>
			) : (
				<>
					<AssessmentGrid
						athletes={eligible}
						metrics={shown}
						grid={grid}
						onChange={(key, text) => {
							setGrid((g) => ({ ...g, [key]: text }));
							touch();
						}}
					/>
					<p className="text-xs text-text-light">{t("coach.physical.assessment.decimals")}</p>
				</>
			)}
			{withoutConsent > 0 && (
				<p className="text-xs text-text-light">
					{t("coach.physical.assessment.withoutConsent", { count: String(withoutConsent) })}
				</p>
			)}

			{!isNew && (
				<Button variant="outline" onClick={() => setConfirmingDelete(true)}>
					{t("coach.physical.assessment.delete")}
				</Button>
			)}

			<div className="sticky bottom-16 z-10 -mx-4 flex flex-wrap items-center justify-between gap-3 border-t border-border bg-surface/95 px-4 py-3 backdrop-blur md:bottom-0">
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
