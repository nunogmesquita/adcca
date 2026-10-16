import { useState } from "react";
import type { AnalysisMode } from "@/api/coachCalendar";
import { SelectField } from "@/components/form/SelectField";
import { Alert } from "@/components/ui/Alert";
import { Button } from "@/components/ui/Button";
import { ConfirmDialog } from "@/components/ui/ConfirmDialog";
import { Dialog, DialogFooter } from "@/components/ui/Dialog";
import { t } from "@/i18n";
import {
	firstHalfSeconds,
	isClockEvent,
	type LiveEvent,
	outcomesFor,
	sortEvents,
} from "../liveGame";
import { type LivePlayer, playerLabel } from "../livePlayers";
import { formatVideoTime, videoSecond } from "../seasonStats";

interface GameEventLogProps {
	readonly events: readonly LiveEvent[];
	readonly players: readonly LivePlayer[];
	readonly teamName: string;
	readonly opponent: string;
	readonly mode: AnalysisMode;
	/** Saves a corrected line; a rejection is shown in the dialog. */
	readonly onSave: (line: LiveEvent) => Promise<void>;
	readonly onDelete: (id: string) => Promise<void>;
	/** Second of the first video link at which the match kicks off; each line then shows its video time. */
	readonly videoKickoff?: number | null;
	readonly halfMinutes?: number;
}

const TEAM_TYPES = new Set([
	"GOAL",
	"SHOT",
	"CORNER",
	"FOUL",
	"YELLOW",
	"RED",
	"GK_THROW",
	"TIMEOUT",
	"TRANSITION",
	"GK_ADVANCED_START",
	"GK_ADVANCED_END",
]);

/** Every line of the game, to fix a minute, a player or an outcome, or to take a line out. */
export function GameEventLog({
	events,
	players,
	teamName,
	opponent,
	mode,
	onSave,
	onDelete,
	videoKickoff = null,
	halfMinutes = 25,
}: GameEventLogProps) {
	const [editing, setEditing] = useState<LiveEvent | null>(null);
	const [deleting, setDeleting] = useState<LiveEvent | null>(null);
	const [error, setError] = useState<string | null>(null);
	const names = new Map(players.map((p) => [p.id, p.name]));
	const lines = sortEvents(events).filter((e) => !isClockEvent(e.type));
	const firstHalf = firstHalfSeconds(sortEvents(events), halfMinutes);

	const describe = (e: LiveEvent) => {
		const parts = [
			`${e.half}.ª ${Math.floor(e.second / 60)}'${String(e.second % 60).padStart(2, "0")}`,
			e.team ? (e.team === "US" ? teamName : opponent) : "",
			t(`coach.live.event.${e.type}`),
		];
		if (e.outcome) parts.push(`(${t(`coach.live.outcome.${e.outcome as "JOGADA"}`)})`);
		if (e.athleteId) parts.push(`· ${names.get(e.athleteId) ?? ""}`);
		if (e.athleteInId) parts.push(`→ ${names.get(e.athleteInId) ?? ""}`);
		if (videoKickoff != null) {
			parts.push(
				`[${t("coach.media.videoTime")} ${formatVideoTime(videoSecond(e.half, e.second, firstHalf, videoKickoff))}]`,
			);
		}
		return parts.filter(Boolean).join(" ");
	};

	const run = async (action: () => Promise<void>) => {
		setError(null);
		try {
			await action();
		} catch (err) {
			setError(err instanceof Error ? err.message : t("coach.stats.correctionError"));
		}
	};

	return (
		<section aria-label={t("coach.stats.correct")} className="space-y-3">
			<h3 className="text-sm font-semibold text-on-surface">{t("coach.stats.correct")}</h3>
			<p className="text-xs text-text-light">{t("coach.stats.correctHint")}</p>
			{error && <Alert>{error}</Alert>}
			{lines.length === 0 && <p className="text-sm text-text-light">{t("coach.stats.noEvents")}</p>}
			<ol className="divide-y divide-border rounded-lg border border-border">
				{lines.map((e) => (
					<li key={e.id} className="flex items-center justify-between gap-2 px-3 py-2 text-sm">
						<span className="min-w-0 text-on-surface">{describe(e)}</span>
						<span className="flex shrink-0 gap-1">
							<button
								type="button"
								onClick={() => setEditing(e)}
								aria-label={`${t("coach.stats.edit")}: ${describe(e)}`}
								className="min-h-11 min-w-11 cursor-pointer rounded text-text-muted transition hover:text-primary"
							>
								<span className="material-symbols-outlined text-[20px]" aria-hidden="true">
									edit
								</span>
							</button>
							<button
								type="button"
								onClick={() => setDeleting(e)}
								aria-label={`${t("coach.stats.delete")}: ${describe(e)}`}
								className="min-h-11 min-w-11 cursor-pointer rounded text-text-muted transition hover:text-status-danger-text"
							>
								<span className="material-symbols-outlined text-[20px]" aria-hidden="true">
									delete
								</span>
							</button>
						</span>
					</li>
				))}
			</ol>

			{editing && (
				<EditDialog
					line={editing}
					players={players}
					teamName={teamName}
					opponent={opponent}
					mode={mode}
					onSave={async (line) => {
						await onSave(line);
						setEditing(null);
					}}
					onClose={() => setEditing(null)}
				/>
			)}
			<ConfirmDialog
				open={deleting !== null}
				title={t("coach.stats.deleteTitle")}
				message={deleting ? describe(deleting) : ""}
				confirmLabel={t("coach.stats.delete")}
				onConfirm={() => {
					const line = deleting;
					setDeleting(null);
					if (line) void run(() => onDelete(line.id));
				}}
				onCancel={() => setDeleting(null)}
			/>
		</section>
	);
}

function EditDialog({
	line,
	players,
	teamName,
	opponent,
	mode,
	onSave,
	onClose,
}: Readonly<{
	line: LiveEvent;
	players: readonly LivePlayer[];
	teamName: string;
	opponent: string;
	mode: AnalysisMode;
	onSave: (line: LiveEvent) => Promise<void>;
	onClose: () => void;
}>) {
	const [half, setHalf] = useState(String(line.half));
	const [minute, setMinute] = useState(String(Math.floor(line.second / 60)));
	const [sec, setSec] = useState(String(line.second % 60));
	const [team, setTeam] = useState(line.team ?? "US");
	const [outcome, setOutcome] = useState(line.outcome ?? "");
	const [athlete, setAthlete] = useState(line.athleteId ?? "");
	const [athleteIn, setAthleteIn] = useState(line.athleteInId ?? "");
	const [error, setError] = useState<string | null>(null);
	const [saving, setSaving] = useState(false);
	const outcomes = outcomesFor(line.type, mode);
	const playerOptions = players.map((p) => ({ value: p.id, label: playerLabel(p) }));
	const seconds = Number(minute) * 60 + Number(sec);
	const invalid =
		!Number.isInteger(seconds) ||
		seconds < 0 ||
		seconds > 3600 ||
		(outcomes.length > 0 && outcome === "");

	const submit = async (e: React.SyntheticEvent) => {
		e.preventDefault();
		if (invalid) return;
		setSaving(true);
		setError(null);
		try {
			await onSave({
				...line,
				half: Number(half) as 1 | 2,
				second: seconds,
				team: TEAM_TYPES.has(line.type) ? (team as "US" | "THEM") : null,
				outcome: outcomes.length > 0 ? outcome : null,
				athleteId: athlete || null,
				athleteInId: line.type === "SUBSTITUTION" ? athleteIn || null : null,
			});
		} catch (err) {
			setError(err instanceof Error ? err.message : t("coach.stats.correctionError"));
		} finally {
			setSaving(false);
		}
	};

	return (
		<Dialog open onClose={onClose} title={t(`coach.live.event.${line.type}`)} maxWidth="max-w-md">
			<form onSubmit={submit} className="space-y-3">
				{error && <Alert>{error}</Alert>}
				<div className="grid grid-cols-3 gap-3">
					<SelectField
						label={t("coach.stats.half")}
						value={half}
						onChange={setHalf}
						options={[
							{ value: "1", label: "1.ª" },
							{ value: "2", label: "2.ª" },
						]}
					/>
					<label className="block">
						<span className="text-label mb-1 block text-on-surface-variant">
							{t("coach.stats.minute")}
						</span>
						<input
							type="number"
							min={0}
							value={minute}
							onChange={(e) => setMinute(e.target.value)}
							className="form-input"
						/>
					</label>
					<label className="block">
						<span className="text-label mb-1 block text-on-surface-variant">
							{t("coach.stats.second")}
						</span>
						<input
							type="number"
							min={0}
							max={59}
							value={sec}
							onChange={(e) => setSec(e.target.value)}
							className="form-input"
						/>
					</label>
				</div>
				{TEAM_TYPES.has(line.type) && (
					<SelectField
						label={t("coach.stats.team")}
						value={team}
						onChange={(v) => setTeam(v as "US" | "THEM")}
						options={[
							{ value: "US", label: teamName },
							{ value: "THEM", label: opponent },
						]}
					/>
				)}
				{outcomes.length > 0 && (
					<SelectField
						label={t("coach.stats.outcome")}
						value={outcome}
						onChange={setOutcome}
						options={outcomes.map((o) => ({ value: o, label: t(`coach.live.outcome.${o}`) }))}
					/>
				)}
				{players.length > 0 && (
					<SelectField
						label={
							line.type === "SUBSTITUTION" ? t("coach.live.whoLeaves") : t("coach.stats.player")
						}
						value={athlete}
						onChange={setAthlete}
						options={playerOptions}
						nullable
						nullLabel={t("coach.live.noPlayer")}
					/>
				)}
				{players.length > 0 && line.type === "SUBSTITUTION" && (
					<SelectField
						label={t("coach.live.whoEnters")}
						value={athleteIn}
						onChange={setAthleteIn}
						options={playerOptions}
						nullable
						nullLabel={t("coach.live.noPlayer")}
					/>
				)}
				<DialogFooter>
					<Button type="button" variant="outline" onClick={onClose}>
						{t("coach.live.cancel")}
					</Button>
					<Button
						type="submit"
						loading={saving}
						loadingText={t("common.saving")}
						disabled={saving || invalid}
					>
						{t("coach.stats.saveLine")}
					</Button>
				</DialogFooter>
			</form>
		</Dialog>
	);
}
