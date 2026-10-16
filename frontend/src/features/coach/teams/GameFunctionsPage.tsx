import { useEffect, useState } from "react";
import {
	deleteFunctionOverride,
	type FunctionDoc,
	fetchFunctionDoc,
	saveFunctionDoc,
} from "@/api/coachTeams";
import { Alert, Button } from "@/components/ui";
import { t } from "@/i18n";
import { FunctionsEditor } from "../components/FunctionsEditor";
import { saveProblem, toSaveRequest } from "../functions/functionDoc";
import { useGame } from "./GameContext";
import { useTeamContext } from "./TeamContext";

/**
 * "Funções de jogo" for this one game. It starts as the team's document; saving makes a version
 * that belongs to this game only, and the team's document stays as it was.
 */
export function GameFunctionsPage() {
	const { teamId } = useTeamContext();
	const { event } = useGame();
	const [saved, setSaved] = useState<FunctionDoc | null>(null);
	const [draft, setDraft] = useState<FunctionDoc | null>(null);
	const [loading, setLoading] = useState(true);
	const [error, setError] = useState<string | null>(null);
	const [busy, setBusy] = useState(false);

	useEffect(() => {
		let cancelled = false;
		setLoading(true);
		setError(null);
		fetchFunctionDoc(teamId, "game", event.id)
			.then((doc) => {
				if (cancelled) return;
				setSaved(doc);
				setDraft(doc);
			})
			.catch((err) => {
				if (!cancelled)
					setError(err instanceof Error ? err.message : t("coach.functions.errorLoad"));
			})
			.finally(() => {
				if (!cancelled) setLoading(false);
			});
		return () => {
			cancelled = true;
		};
	}, [teamId, event.id]);

	if (loading) return <p className="text-sm text-text-light">{t("coach.functions.loading")}</p>;
	if (!draft || !saved) return <Alert>{error ?? t("coach.functions.errorLoad")}</Alert>;

	const dirty = JSON.stringify(draft) !== JSON.stringify(saved);
	const problem = saveProblem(draft);

	const run = async (action: () => Promise<void>) => {
		setBusy(true);
		setError(null);
		try {
			await action();
		} catch (err) {
			setError(err instanceof Error ? err.message : t("coach.functions.errorSave"));
		} finally {
			setBusy(false);
		}
	};

	const save = () =>
		run(async () => {
			const next = await saveFunctionDoc(teamId, "game", toSaveRequest(draft), event.id);
			setSaved(next);
			setDraft(next);
		});

	const useTeamVersion = () =>
		run(async () => {
			await deleteFunctionOverride(teamId, "game", event.id);
			const next = await fetchFunctionDoc(teamId, "game", event.id);
			setSaved(next);
			setDraft(next);
		});

	return (
		<div className="space-y-5">
			<Alert
				tone="info"
				action={
					saved.override ? (
						<Button variant="outline" onClick={useTeamVersion} disabled={busy}>
							{t("coach.games.useTeamFunctions")}
						</Button>
					) : undefined
				}
			>
				{saved.override ? t("coach.games.functionsOverride") : t("coach.games.functionsTeam")}
			</Alert>
			{error && <Alert>{error}</Alert>}
			<FunctionsEditor doc={draft} onChange={setDraft} />
			<div className="sticky bottom-16 z-10 -mx-4 flex flex-wrap items-center justify-end gap-3 border-t border-border bg-surface/95 px-4 py-3 backdrop-blur md:bottom-0">
				<Button
					onClick={save}
					loading={busy}
					loadingText={t("common.saving")}
					disabled={busy || !dirty || problem !== null}
				>
					{t("coach.games.saveFunctions")}
				</Button>
			</div>
		</div>
	);
}
