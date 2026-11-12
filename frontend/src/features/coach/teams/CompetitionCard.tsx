import { useCallback, useState } from "react";
import { Link } from "react-router";
import { type CompetitionUpdate, deleteCompetition, updateCompetition } from "@/api/coachTeams";
import { Alert, Button, ConfirmDialog, Icon, LoadingState } from "@/components/ui";
import { t } from "@/i18n";
import { CompetitionForm } from "../components/CompetitionForm";
import { useTeamContext, useTeamFeatures } from "./TeamContext";

function messageOf(err: unknown, fallback: string): string {
	return err instanceof Error && err.message ? err.message : fallback;
}

/**
 * The team's competition and its standings. The competition itself (name, série, the federation's
 * results link) is set in the macrociclo and read from the team; the standings are typed by hand here.
 */
export function CompetitionCard() {
	const { teamId, competition, onCompetitionChange } = useTeamContext();
	const { setScores } = useTeamFeatures();
	const [editing, setEditing] = useState(false);
	const [saving, setSaving] = useState(false);
	const [saveError, setSaveError] = useState<string | null>(null);
	const [confirmingDelete, setConfirmingDelete] = useState(false);
	const [deleting, setDeleting] = useState(false);
	const [deleteError, setDeleteError] = useState<string | null>(null);

	const handleSave = useCallback(
		async (data: CompetitionUpdate) => {
			setSaving(true);
			setSaveError(null);
			try {
				onCompetitionChange?.(await updateCompetition(teamId, data));
				setEditing(false);
			} catch (err) {
				setSaveError(messageOf(err, t("coach.competition.errorSave")));
			} finally {
				setSaving(false);
			}
		},
		[teamId, onCompetitionChange],
	);

	async function handleDelete() {
		setDeleting(true);
		setDeleteError(null);
		try {
			await deleteCompetition(teamId);
			onCompetitionChange?.(null);
			setConfirmingDelete(false);
		} catch (err) {
			setDeleteError(messageOf(err, t("coach.competition.errorDelete")));
			setConfirmingDelete(false);
		} finally {
			setDeleting(false);
		}
	}

	if (competition === undefined) {
		return <LoadingState />;
	}

	if (editing && competition) {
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
			<div className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-dashed border-border bg-surface px-4 py-4 text-sm text-text-light">
				<span>{t("coach.competition.setInMacrociclo")}</span>
				<Link
					to={`/treinador/equipas/${teamId}/planos/macrociclo`}
					className="font-medium text-primary hover:underline"
				>
					{t("coach.competition.macrociclo")}
				</Link>
			</div>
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
						<Icon name="leaderboard" size={16} />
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
					{competition.resultsUrl && (
						<p className="mt-1 text-xs">
							<a
								href={competition.resultsUrl}
								target="_blank"
								rel="noopener noreferrer"
								className="font-medium text-primary hover:underline"
							>
								{t("coach.competition.officialResults")}
							</a>
						</p>
					)}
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
					<Button size="sm" variant="danger" onClick={() => setConfirmingDelete(true)}>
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
