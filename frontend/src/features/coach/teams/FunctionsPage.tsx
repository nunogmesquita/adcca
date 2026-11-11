import { useCallback, useEffect, useState } from "react";
import {
	copyFunctionDoc,
	type FunctionDoc,
	type FunctionDocKind,
	fetchFunctionDoc,
	fetchFunctionDocSources,
	saveFunctionDoc,
} from "@/api/coachTeams";
import { Alert, Button, ConfirmDialog, LoadingState } from "@/components/ui";
import { t } from "@/i18n";
import { CopyFunctionDocDialog } from "../components/CopyFunctionDocDialog";
import { FunctionsEditor } from "../components/FunctionsEditor";
import { FunctionsPoster } from "../components/FunctionsPoster";
import { saveProblem, toSaveRequest } from "../functions/functionDoc";
import { useTeamContext } from "./TeamContext";

const KINDS: FunctionDocKind[] = ["game", "training"];

/** "Funções de jogo" and "Funções de treino": who does what at each moment, for this team. */
export function FunctionsPage() {
	const { teamId, teamName, sport, level } = useTeamContext();
	const [kind, setKind] = useState<FunctionDocKind>("game");
	const [saved, setSaved] = useState<FunctionDoc | null>(null);
	const [draft, setDraft] = useState<FunctionDoc | null>(null);
	const [loading, setLoading] = useState(true);
	const [error, setError] = useState<string | null>(null);
	const [saving, setSaving] = useState(false);
	const [justSaved, setJustSaved] = useState(false);
	const [copying, setCopying] = useState(false);

	useEffect(() => {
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
				setError(err instanceof Error ? err.message : t("coach.functions.errorLoad"));
			})
			.finally(() => {
				if (!cancelled) setLoading(false);
			});
		return () => {
			cancelled = true;
		};
	}, [teamId, kind]);

	const dirty = draft !== null && saved !== null && JSON.stringify(draft) !== JSON.stringify(saved);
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
			setError(err instanceof Error ? err.message : t("coach.functions.errorSave"));
		} finally {
			setSaving(false);
		}
	};

	const loadSources = useCallback(() => fetchFunctionDocSources(teamId, kind), [teamId, kind]);

	return (
		<div className="space-y-6">
			<div>
				<h2 className="text-lg font-semibold text-on-surface">{t("coach.functions.title")}</h2>
				<p className="mt-1 max-w-xl text-sm text-text-light">{t("coach.functions.subtitle")}</p>
			</div>

			<div className="flex flex-wrap items-center justify-between gap-3">
				<div role="tablist" className="inline-flex gap-1 rounded-lg bg-surface-container p-1">
					{KINDS.map((option) => (
						<button
							key={option}
							type="button"
							role="tab"
							aria-selected={kind === option}
							onClick={() => switchKind(option)}
							className={`min-h-11 cursor-pointer rounded-md px-4 text-sm font-medium transition ${
								kind === option
									? "bg-surface text-primary shadow-sm"
									: "text-text-light hover:text-on-surface"
							}`}
						>
							{option === "game"
								? t("coach.functions.kindGame")
								: t("coach.functions.kindTraining")}
						</button>
					))}
				</div>
				<div className="flex flex-wrap gap-2">
					<Button variant="outline" onClick={() => setCopying(true)}>
						{t("coach.functions.copyFrom")}
					</Button>
					<Button variant="outline" onClick={() => window.print()} disabled={!draft || dirty}>
						{t("coach.functions.print")}
					</Button>
				</div>
			</div>

			{error && <Alert>{error}</Alert>}
			{loading && <LoadingState />}

			{draft && !loading && (
				<>
					<FunctionsEditor
						doc={draft}
						onChange={(next) => {
							setJustSaved(false);
							setDraft(next);
						}}
					/>

					<div className="sticky bottom-16 z-10 -mx-4 flex flex-wrap items-center justify-between gap-3 border-t border-border bg-surface/95 px-4 py-3 backdrop-blur md:bottom-0">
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

					<FunctionsPoster doc={draft} teamName={teamName} subtitle={`${sport} · ${level}`} />
				</>
			)}

			{copying && (
				<CopyFunctionDocDialog
					loadSources={loadSources}
					onCopy={async (sourceTeamId) => {
						const next = await copyFunctionDoc(teamId, kind, sourceTeamId);
						setSaved(next);
						setDraft(next);
						setJustSaved(true);
						setCopying(false);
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
		</div>
	);
}
