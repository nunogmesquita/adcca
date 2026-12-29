import { useState } from "react";
import {
	type CompetitionInput,
	createCompetition,
	deleteCompetition,
	type TeamCompetition,
	updateCompetition,
} from "@/api/coachTeams";
import { ActionMenu, Alert, ConfirmDialog, CreateButton, ListRow, RowList } from "@/components/ui";
import { useReadOnly } from "@/contexts/ReadOnlyContext";
import { t } from "@/i18n";
import { errorMessage } from "@/utils/errorMessage";
import { competitionLabel } from "../competitions";
import { CompetitionDialog } from "./CompetitionDialog";

interface CompetitionsSectionProps {
	readonly teamId: string;
	/** The team's competitions of its season, in the order they were added. */
	readonly competitions: readonly TeamCompetition[];
	/** A set result reads as sets won and lost (volleyball). */
	readonly setScores?: boolean;
	/** The list changed: one was added, saved or removed. */
	readonly onChange: () => Promise<void>;
}

/** What a league shows under its name: its place and its table, from its games. */
function standing(entry: TeamCompetition, setScores: boolean): string {
	const parts: string[] = [];
	if (entry.kind === "CUP") parts.push(t("coach.competition.kindCUP"));
	if (entry.position != null) {
		parts.push(t("coach.competition.positionPlace", { position: String(entry.position) }));
	}
	if (entry.table && entry.table.played > 0) {
		parts.push(
			setScores
				? t("coach.competition.statsLineSets", entry.table)
				: t("coach.competition.statsLine", entry.table),
		);
	} else {
		parts.push(t("coach.competition.games", { count: String(entry.games) }));
	}
	return parts.join(" · ");
}

/**
 * The team's competitions of the season, one row per phase or cup: the list an official game picks
 * its competition from. A league shows its table, worked out from its games.
 */
export function CompetitionsSection({
	teamId,
	competitions,
	setScores = false,
	onChange,
}: CompetitionsSectionProps) {
	const readOnly = useReadOnly();
	const [editing, setEditing] = useState<TeamCompetition | "new" | null>(null);
	const [removing, setRemoving] = useState<TeamCompetition | null>(null);
	const [busy, setBusy] = useState(false);
	const [error, setError] = useState<string | null>(null);

	const save = async (input: CompetitionInput) => {
		if (editing === "new") await createCompetition(teamId, input);
		else if (editing) await updateCompetition(teamId, editing.id, input);
		await onChange();
	};

	const remove = async () => {
		if (!removing) return;
		setBusy(true);
		setError(null);
		try {
			await deleteCompetition(teamId, removing.id);
			await onChange();
		} catch (err) {
			setError(errorMessage(err, t("coach.competition.errorDelete")));
		} finally {
			setBusy(false);
			setRemoving(null);
		}
	};

	return (
		<section aria-label={t("coach.competition.title")} className="space-y-3">
			<div className="flex items-center justify-between gap-3">
				<div>
					<h3 className="text-sm font-semibold text-text-light">{t("coach.competition.title")}</h3>
					<p className="text-xs text-text-light">{t("coach.competition.hint")}</p>
				</div>
				{!readOnly && (
					<CreateButton
						inSection
						label={t("coach.competition.add")}
						onClick={() => setEditing("new")}
					/>
				)}
			</div>
			{error && <Alert>{error}</Alert>}
			{competitions.length === 0 ? (
				<p className="rounded-xl border border-dashed border-border px-4 py-3 text-sm text-text-light">
					{t("coach.competition.empty")}
				</p>
			) : (
				<RowList>
					{competitions.map((entry) => (
						<ListRow
							key={entry.id}
							title={competitionLabel(entry)}
							subtitle={standing(entry, setScores)}
							end={
								entry.resultsUrl ? (
									<a
										href={entry.resultsUrl}
										target="_blank"
										rel="noopener noreferrer"
										className="text-sm font-medium text-primary hover:underline"
									>
										{t("coach.competition.officialResults")}
									</a>
								) : undefined
							}
							action={
								readOnly ? undefined : (
									<ActionMenu
										label={competitionLabel(entry)}
										actions={[
											{
												key: "edit",
												label: t("coach.competition.edit"),
												icon: "edit",
												onSelect: () => setEditing(entry),
											},
											{
												key: "delete",
												label: t("coach.competition.delete"),
												icon: "delete",
												variant: "danger",
												onSelect: () => setRemoving(entry),
											},
										]}
									/>
								)
							}
						/>
					))}
				</RowList>
			)}
			{editing && (
				<CompetitionDialog
					entry={editing === "new" ? null : editing}
					onSave={save}
					onClose={() => setEditing(null)}
				/>
			)}
			<ConfirmDialog
				open={removing !== null}
				title={t("coach.competition.deleteTitle")}
				message={t("coach.competition.deleteConfirm", {
					name: removing ? competitionLabel(removing) : "",
				})}
				confirmLabel={t("coach.competition.delete")}
				loading={busy}
				onConfirm={() => void remove()}
				onCancel={() => setRemoving(null)}
			>
				{removing && removing.games > 0 && (
					<p className="text-sm text-text-light">
						{t("coach.competition.deleteGames", { count: String(removing.games) })}
					</p>
				)}
			</ConfirmDialog>
		</section>
	);
}
