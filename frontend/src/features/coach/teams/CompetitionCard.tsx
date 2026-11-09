import { useCallback, useEffect, useState } from "react";
import {
	type CompetitionUpdate,
	deleteCompetition,
	fetchCompetition,
	type TeamCompetition,
	updateCompetition,
} from "@/api/coachTeams";
import { Alert, Button, ConfirmDialog } from "@/components/ui";
import { t } from "@/i18n";
import { CompetitionForm } from "../components/CompetitionForm";
import { useTeamContext, useTeamFeatures } from "./TeamContext";

function messageOf(err: unknown, fallback: string): string {
	return err instanceof Error && err.message ? err.message : fallback;
}

/** The team's league standings: shown at a glance, edited by hand. */
export function CompetitionCard() {
	const { teamId } = useTeamContext();
	const { setScores } = useTeamFeatures();
	const [competition, setCompetition] = useState<TeamCompetition | null>(null);
	const [loading, setLoading] = useState(true);
	const [loadError, setLoadError] = useState<string | null>(null);
	const [editing, setEditing] = useState(false);
	const [saving, setSaving] = useState(false);
	const [saveError, setSaveError] = useState<string | null>(null);
	const [confirmingDelete, setConfirmingDelete] = useState(false);
	const [deleting, setDeleting] = useState(false);
	const [deleteError, setDeleteError] = useState<string | null>(null);
	const [reloads, setReloads] = useState(0);

	useEffect(() => {
		let cancelled = false;
		// Re-run on retry; `reloads` only exists to trigger this effect.
		void reloads;
		setLoading(true);
		setLoadError(null);
		fetchCompetition(teamId)
			.then((data) => {
				if (!cancelled) setCompetition(data);
			})
			.catch((err) => {
				if (!cancelled) setLoadError(messageOf(err, t("coach.competition.errorLoad")));
			})
			.finally(() => {
				if (!cancelled) setLoading(false);
			});
		return () => {
			cancelled = true;
		};
	}, [teamId, reloads]);

	const handleSave = useCallback(
		async (data: CompetitionUpdate) => {
			setSaving(true);
			setSaveError(null);
			try {
				setCompetition(await updateCompetition(teamId, data));
				setEditing(false);
			} catch (err) {
				setSaveError(messageOf(err, t("coach.competition.errorSave")));
			} finally {
				setSaving(false);
			}
		},
		[teamId],
	);

	async function handleDelete() {
		setDeleting(true);
		setDeleteError(null);
		try {
			await deleteCompetition(teamId);
			setCompetition(null);
			setConfirmingDelete(false);
		} catch (err) {
			setDeleteError(messageOf(err, t("coach.competition.errorDelete")));
			setConfirmingDelete(false);
		} finally {
			setDeleting(false);
		}
	}

	if (loading) {
		return <p className="text-sm text-text-light">{t("coach.competition.loading")}</p>;
	}

	if (loadError) {
		return (
			<Alert
				action={
					<Button size="sm" variant="outline" onClick={() => setReloads((n) => n + 1)}>
						{t("common.retry")}
					</Button>
				}
			>
				{loadError}
			</Alert>
		);
	}

	if (editing) {
		return (
			<div className="rounded-xl border border-border bg-surface p-5">
				<CompetitionForm
					initial={competition}
					saving={saving}
					error={saveError}
					onSave={handleSave}
					sets={setScores}
					onCancel={() => {
						setEditing(false);
						setSaveError(null);
					}}
				/>
			</div>
		);
	}

	if (!competition) {
		return (
			<button
				type="button"
				onClick={() => setEditing(true)}
				className="flex w-full cursor-pointer items-center justify-center gap-2 rounded-xl border border-dashed border-border bg-surface px-4 py-4 text-sm font-medium text-text-light transition hover:border-primary hover:text-primary"
			>
				<span className="material-symbols-outlined text-[18px]" aria-hidden="true">
					add
				</span>
				{t("coach.competition.add")}
			</button>
		);
	}

	return (
		<div className="rounded-xl border border-border bg-surface p-5">
			<div className="flex flex-wrap items-start justify-between gap-3">
				<div className="min-w-0">
					<h3 className="text-sm font-semibold text-on-surface">
						{competition.competitionName}
						{competition.serie != null && ` · ${t("coach.competition.serie")} ${competition.serie}`}
					</h3>
					<p className="mt-1 flex items-start gap-1.5 text-xs text-text-light">
						<span className="material-symbols-outlined text-[16px]" aria-hidden="true">
							leaderboard
						</span>
						<span>
							{competition.position != null &&
								`${t("coach.competition.positionPlace", { position: String(competition.position) })} · `}
							{competition.points} {t("coach.competition.points").toLowerCase()} ·{" "}
							{setScores
								? t("coach.competition.statsLineSets", {
										gamesPlayed: String(competition.gamesPlayed),
										wins: String(competition.wins),
										losses: String(competition.losses),
										setsWon: String(competition.goalsFor),
										setsLost: String(competition.goalsAgainst),
									})
								: t("coach.competition.statsLine", {
										gamesPlayed: String(competition.gamesPlayed),
										wins: String(competition.wins),
										draws: String(competition.draws),
										losses: String(competition.losses),
										goalsFor: String(competition.goalsFor),
										goalsAgainst: String(competition.goalsAgainst),
									})}
						</span>
					</p>
					{competition.nextOpponents.length > 0 && (
						<p className="mt-1 text-xs text-text-light">
							{t("coach.competition.nextPrefix")} {competition.nextOpponents.join(" · ")}
						</p>
					)}
				</div>
				<div className="flex items-center gap-1">
					<Button size="sm" variant="ghost" onClick={() => setEditing(true)}>
						{t("coach.competition.edit")}
					</Button>
					<Button size="sm" variant="ghost" onClick={() => setConfirmingDelete(true)}>
						{t("coach.competition.delete")}
					</Button>
				</div>
			</div>

			{deleteError && <Alert className="mt-3">{deleteError}</Alert>}

			<ConfirmDialog
				open={confirmingDelete}
				title={t("coach.competition.deleteTitle")}
				message={t("coach.competition.deleteConfirm")}
				loading={deleting}
				onConfirm={handleDelete}
				onCancel={() => setConfirmingDelete(false)}
			/>
		</div>
	);
}
