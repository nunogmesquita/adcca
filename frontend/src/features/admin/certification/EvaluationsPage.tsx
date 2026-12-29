import { useEffect, useState } from "react";
import { useParams } from "react-router";
import {
	type EvaluationRound,
	fetchEvaluations,
	type PlayerEvaluation,
	saveEvaluations,
	type TeamEvaluations,
} from "@/api/certification";
import {
	Alert,
	BackLink,
	Button,
	EmptyState,
	LoadingState,
	PageHeader,
	SegmentedControl,
} from "@/components/ui";
import { showSuccess } from "@/components/ui/SuccessToast";
import { t } from "@/i18n";
import { errorMessage } from "@/utils/errorMessage";
import { PlayerEvaluationRow } from "./components/PlayerEvaluationRow";
import { NOT_EVALUATED, TRAITS } from "./traits";

/** What was changed and not saved yet, by round and player. */
type Changes = Record<EvaluationRound, Record<string, PlayerEvaluation>>;
const NO_CHANGES: Changes = { 1: {}, 2: {} };
const ROUNDS: readonly EvaluationRound[] = [1, 2];

/** The behaviour evaluation of a team, twice a season. Only the direction fills it in and sees it. */
export function EvaluationsPage() {
	const { teamId = "" } = useParams();
	const [team, setTeam] = useState<TeamEvaluations | null>(null);
	const [round, setRound] = useState<EvaluationRound>(1);
	const [changes, setChanges] = useState<Changes>(NO_CHANGES);
	const [saving, setSaving] = useState(false);
	const [error, setError] = useState<string | null>(null);

	useEffect(() => {
		let current = true;
		fetchEvaluations(teamId)
			.then((loaded) => current && setTeam(loaded))
			.catch((err) => {
				if (!current) return;
				setError(errorMessage(err, t("admin.certification.evaluation.errorLoad")));
			});
		return () => {
			current = false;
		};
	}, [teamId]);

	const dirty = ROUNDS.some((r) => Object.keys(changes[r]).length > 0);
	// Closing the tab with a squad half rated would lose it all.
	useEffect(() => {
		if (!dirty) return;
		const warn = (event: BeforeUnloadEvent) => event.preventDefault();
		window.addEventListener("beforeunload", warn);
		return () => window.removeEventListener("beforeunload", warn);
	}, [dirty]);

	const save = async () => {
		setSaving(true);
		setError(null);
		try {
			for (const r of ROUNDS) {
				const players = Object.entries(changes[r]).map(([athleteId, evaluation]) => ({
					athleteId,
					...evaluation,
				}));
				if (players.length === 0) continue;
				setTeam(await saveEvaluations(teamId, r, players));
				setChanges((before) => ({ ...before, [r]: {} }));
			}
			showSuccess();
		} catch (err) {
			setError(errorMessage(err, t("admin.certification.evaluation.errorSave")));
		} finally {
			setSaving(false);
		}
	};

	const traits = TRAITS.filter((trait) => trait !== "performance" || team?.withPerformance);
	return (
		<div className="space-y-5">
			<BackLink to="/admin/certificacao">{t("admin.certification.evaluation.back")}</BackLink>
			<PageHeader
				title={t("admin.certification.evaluation.title")}
				subtitle={
					team &&
					t("admin.certification.evaluation.subtitle", {
						team: team.teamName,
						season: team.season,
					})
				}
			/>
			{error && <Alert>{error}</Alert>}
			{!team && !error && <LoadingState />}
			{team?.players.length === 0 && (
				<EmptyState message={t("admin.certification.evaluation.empty")} />
			)}
			{team && team.players.length > 0 && (
				<>
					<SegmentedControl
						legend={t("admin.certification.evaluation.round")}
						name="evaluation-round"
						fill={false}
						value={String(round)}
						options={[
							{ value: "1", label: t("admin.certification.evaluation.round1") },
							{ value: "2", label: t("admin.certification.evaluation.round2") },
						]}
						onChange={(value) => setRound(value === "2" ? 2 : 1)}
					/>
					<p className="text-sm text-text-light">{t("admin.certification.evaluation.scale")}</p>
					<ul>
						{team.players.map((player) => (
							<PlayerEvaluationRow
								key={`${player.athleteId}-${round}`}
								player={player}
								traits={traits}
								value={changes[round][player.athleteId] ?? player.rounds[round] ?? NOT_EVALUATED}
								disabled={saving}
								onChange={(value) =>
									setChanges((before) => ({
										...before,
										[round]: { ...before[round], [player.athleteId]: value },
									}))
								}
							/>
						))}
					</ul>
					<div
						data-bottom-bar
						className="sticky bottom-16 z-10 -mx-4 flex flex-wrap items-center justify-end gap-3 border-t border-border bg-surface/95 px-4 py-3 backdrop-blur md:bottom-0"
					>
						{dirty && (
							<p role="status" className="text-sm text-text-light">
								{t("admin.certification.evaluation.unsaved")}
							</p>
						)}
						<Button
							disabled={!dirty}
							loading={saving}
							loadingText={t("admin.certification.evaluation.saving")}
							onClick={save}
						>
							{t("admin.certification.evaluation.save")}
						</Button>
					</div>
				</>
			)}
		</div>
	);
}
