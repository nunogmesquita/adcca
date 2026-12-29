import { useCallback, useEffect, useRef, useState } from "react";
import {
	copyFunctionDoc,
	type FunctionDoc,
	type FunctionDocKind,
	fetchFunctionDoc,
	fetchFunctionDocSources,
	saveFunctionDoc,
} from "@/api/coachTeams";
import { Alert, Button, ConfirmDialog, LoadingState, showSuccess } from "@/components/ui";
import { SegmentedControl } from "@/components/ui/SegmentedControl";
import { useReadOnly } from "@/contexts/ReadOnlyContext";
import { t } from "@/i18n";
import { errorMessage } from "@/utils/errorMessage";
import { saveProblem, toSaveRequest } from "../functions/functionDoc";
import { useTeamContext } from "../teams/TeamContext";
import { FunctionsEditor } from "./FunctionsEditor";
import { FunctionsPoster } from "./FunctionsPoster";
import { ImportFromTeamDialog } from "./ImportFromTeamDialog";

const KINDS: FunctionDocKind[] = ["game", "training"];

interface FunctionsSectionProps {
	/** Changes when the team's staff does: the document's columns are its people, so it loads again. */
	readonly staffKey?: string;
}

/** "Funções de jogo" and "Funções de treino": who does what at each moment, for this team, under its staff. */
export function FunctionsSection({ staffKey = "" }: FunctionsSectionProps) {
	const { teamId, teamName, sport, level } = useTeamContext();
	const [kind, setKind] = useState<FunctionDocKind>("game");
	const [saved, setSaved] = useState<FunctionDoc | null>(null);
	const [draft, setDraft] = useState<FunctionDoc | null>(null);
	const [loading, setLoading] = useState(true);
	const [error, setError] = useState<string | null>(null);
	const [saving, setSaving] = useState(false);
	const [justSaved, setJustSaved] = useState(false);
	const [copying, setCopying] = useState(false);
	const readOnly = useReadOnly();

	const dirty = draft !== null && saved !== null && JSON.stringify(draft) !== JSON.stringify(saved);
	const unsaved = useRef(false);
	unsaved.current = dirty;
	const shown = useRef("");

	// biome-ignore lint/correctness/useExhaustiveDependencies: staffKey only says when to load again
	useEffect(() => {
		// A change of staff never throws away what is being written: saving brings the new columns.
		const doc = `${teamId}|${kind}`;
		if (shown.current === doc && unsaved.current) return;
		shown.current = doc;
		let cancelled = false;
		setLoading(true);
		setError(null);
		setJustSaved(false);
		fetchFunctionDoc(teamId, kind)
			.then((doc) => {
				if (cancelled) return;
				setSaved(doc);
				setDraft(doc);
			})
			.catch((err) => {
				if (cancelled) return;
				setSaved(null);
				setDraft(null);
				setError(errorMessage(err, t("coach.functions.errorLoad")));
			})
			.finally(() => {
				if (!cancelled) setLoading(false);
			});
		return () => {
			cancelled = true;
		};
	}, [teamId, kind, staffKey]);

	const problem = draft ? saveProblem(draft) : null;

	const [pendingKind, setPendingKind] = useState<FunctionDocKind | null>(null);
	const switchKind = (next: FunctionDocKind) => {
		if (next === kind) return;
		if (dirty) setPendingKind(next);
		else setKind(next);
	};

	const save = async () => {
		if (!draft || problem) return;
		setSaving(true);
		setError(null);
		try {
			const next = await saveFunctionDoc(teamId, kind, toSaveRequest(draft));
			setSaved(next);
			setDraft(next);
			setJustSaved(true);
		} catch (err) {
			setError(errorMessage(err, t("coach.functions.errorSave")));
		} finally {
			setSaving(false);
		}
	};

	const loadSources = useCallback(() => fetchFunctionDocSources(teamId, kind), [teamId, kind]);

	return (
		<section aria-labelledby="team-functions" className="space-y-6">
			<div>
				<h2 id="team-functions" className="text-lg font-semibold text-on-surface">
					{t("coach.functions.title")}
				</h2>
				<p className="mt-1 max-w-xl text-sm text-text-light">{t("coach.functions.subtitle")}</p>
			</div>

			<div className="flex flex-wrap items-center justify-between gap-3">
				<SegmentedControl
					fill={false}
					legend={t("coach.functions.title")}
					name="functions-kind"
					options={KINDS.map((option) => ({
						value: option,
						label:
							option === "game" ? t("coach.functions.kindGame") : t("coach.functions.kindTraining"),
					}))}
					value={kind}
					onChange={switchKind}
				/>
				<div className="flex flex-wrap gap-2">
					{!readOnly && (
						<Button variant="outline" onClick={() => setCopying(true)}>
							{t("coach.importTeam.open")}
						</Button>
					)}
					<Button variant="outline" onClick={() => window.print()} disabled={!draft || dirty}>
						{t("coach.functions.print")}
					</Button>
				</div>
			</div>

			{error && <Alert>{error}</Alert>}
			{loading && <LoadingState />}

			{draft && !loading && (
				<>
					{/* Read-only: the document shows as it is, every control off. */}
					<fieldset disabled={readOnly} className="min-w-0">
						<FunctionsEditor
							doc={draft}
							onChange={(next) => {
								setJustSaved(false);
								setDraft(next);
							}}
						/>
					</fieldset>

					{!readOnly && (
						<div className="flex flex-wrap items-center justify-between gap-3">
							<p className="text-sm text-text-light" role="status">
								{(() => {
									if (dirty) return t("coach.functions.unsaved");
									if (justSaved) return t("coach.functions.saved");
									if (saved?.updatedByName) {
										return t("coach.functions.lastSaved", { name: saved.updatedByName });
									}
									return "";
								})()}
							</p>
							<Button
								onClick={save}
								loading={saving}
								loadingText={t("common.saving")}
								disabled={saving || !dirty || problem !== null}
							>
								{t("coach.functions.save")}
							</Button>
						</div>
					)}

					<FunctionsPoster doc={draft} teamName={teamName} subtitle={`${sport} · ${level}`} />
				</>
			)}

			{copying && (
				<ImportFromTeamDialog
					loadSources={loadSources}
					hint={t("coach.functions.importHint")}
					replaces={saved?.version != null ? t("coach.functions.importReplaces") : undefined}
					unsaved={dirty}
					onImport={async (source) => {
						const next = await copyFunctionDoc(teamId, kind, source.teamId);
						setSaved(next);
						setDraft(next);
						setJustSaved(false);
						setCopying(false);
						showSuccess(t("coach.importTeam.done", { team: source.teamName }));
					}}
					onClose={() => setCopying(false)}
				/>
			)}
			<ConfirmDialog
				open={pendingKind !== null}
				title={t("common.discard.title")}
				message={t("coach.functions.discardConfirm")}
				confirmLabel={t("common.discard.confirm")}
				cancelLabel={t("common.discard.keepEditing")}
				onConfirm={() => {
					if (pendingKind) setKind(pendingKind);
					setPendingKind(null);
				}}
				onCancel={() => setPendingKind(null)}
			/>
		</section>
	);
}
