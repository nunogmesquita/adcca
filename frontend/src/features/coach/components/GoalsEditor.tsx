import { useState } from "react";
import { NumberInput } from "@/components/form/NumberInput";
import { SelectField } from "@/components/form/SelectField";
import { Alert } from "@/components/ui/Alert";
import { Button } from "@/components/ui/Button";
import { ChipGroup } from "@/components/ui/ChipGroup";
import { IconButton } from "@/components/ui/IconButton";
import { useReadOnly } from "@/contexts/ReadOnlyContext";
import { t } from "@/i18n";
import { errorMessage } from "@/utils/errorMessage";
import { goalText } from "../live/goalText";
import { type GOAL_TYPES, type LiveEvent, sortEvents, type Team } from "../live/liveGame";
import { type LivePlayer, playerLabel } from "../live/livePlayers";

interface GoalsEditorProps {
	readonly events: readonly LiveEvent[];
	readonly players: readonly LivePlayer[];
	readonly teamName: string;
	readonly opponent: string;
	readonly halfMinutes: number;
	/** Whether goals name who scored. */
	readonly recordPlayers: boolean;
	readonly onAdd: (goal: LiveEvent) => Promise<void>;
	/** Opens a goal to say its origin and who made it. */
	readonly onEdit: (goal: LiveEvent) => void;
	readonly onDelete: (id: string) => Promise<void>;
}

/** After the game: the goals, one by one, to complete, take off or put in with who scored. */
export function GoalsEditor({
	events,
	players,
	teamName,
	opponent,
	halfMinutes,
	recordPlayers,
	onAdd,
	onEdit,
	onDelete,
}: GoalsEditorProps) {
	const readOnly = useReadOnly();
	const [adding, setAdding] = useState(false);
	const [team, setTeam] = useState<Team>("US");
	const [scorer, setScorer] = useState("");
	const [half, setHalf] = useState<"1" | "2">("1");
	const [minute, setMinute] = useState(0);
	const [busy, setBusy] = useState(false);
	const [error, setError] = useState<string | null>(null);
	const goals = sortEvents(events).filter((e) => e.type === "GOAL");

	const run = async (work: () => Promise<void>) => {
		setBusy(true);
		setError(null);
		try {
			await work();
			return true;
		} catch (err) {
			setError(errorMessage(err, t("coach.stats.correctionError")));
			return false;
		} finally {
			setBusy(false);
		}
	};

	const add = async () => {
		const done = await run(() =>
			onAdd({
				id: crypto.randomUUID(),
				half: half === "1" ? 1 : 2,
				second: Math.min(minute, halfMinutes) * 60,
				seq: Date.now(),
				team,
				type: "GOAL",
				outcome: null,
				athleteId: team === "US" && scorer ? scorer : null,
				athleteInId: null,
				details: null,
				recordedAt: new Date().toISOString(),
			} as LiveEvent),
		);
		if (done) {
			setAdding(false);
			setScorer("");
			setMinute(0);
		}
	};

	return (
		<section aria-label={t("coach.live.goals")} className="space-y-3">
			<h3 className="text-sm font-semibold text-on-surface">{t("coach.live.goals")}</h3>
			{goals.length === 0 && <p className="text-sm text-text-light">{t("coach.stats.noGoals")}</p>}
			<ul className="divide-y divide-border rounded-lg border border-border bg-surface">
				{goals.map((goal) => {
					const text = goalText(goal, { players, teamName, opponent });
					const origin = goal.outcome
						? t(`coach.live.outcome.${goal.outcome as (typeof GOAL_TYPES)[number]}`)
						: t("coach.report.originGroup.UNKNOWN");
					return (
						<li
							key={goal.id}
							className="flex min-h-11 items-center justify-between gap-2 px-3 text-sm"
						>
							{readOnly ? (
								<span className="py-2">
									<span className="block text-on-surface">{text}</span>
									<span className="block text-xs text-text-light">{origin}</span>
								</span>
							) : (
								<button
									type="button"
									aria-label={t("coach.stats.editGoal", { goal: `${text}, ${origin}` })}
									onClick={() => onEdit(goal)}
									className="group min-h-11 min-w-0 flex-1 cursor-pointer py-2 text-start focus-visible:outline-2 focus-visible:outline-primary"
								>
									<span className="block text-on-surface group-hover:underline">{text}</span>
									<span
										className={`block text-xs ${goal.outcome ? "text-text-light" : "font-semibold text-status-warning-text"}`}
									>
										{origin}
									</span>
								</button>
							)}
							{!readOnly && (
								<IconButton
									icon="delete"
									label={t("coach.stats.removeGoal", { goal: text })}
									disabled={busy}
									onClick={() => void run(() => onDelete(goal.id))}
								/>
							)}
						</li>
					);
				})}
			</ul>
			{error && <Alert>{error}</Alert>}
			{!readOnly && !adding && (
				<Button variant="outline" onClick={() => setAdding(true)}>
					{t("coach.stats.addGoal")}
				</Button>
			)}
			{adding && (
				<div className="space-y-3 rounded-lg border border-border bg-surface p-3">
					<ChipGroup<Team>
						legend={t("coach.stats.goalTeam")}
						name="goal-team"
						value={team}
						options={[
							{ value: "US", label: teamName },
							{ value: "THEM", label: opponent },
						]}
						onChange={setTeam}
					/>
					{team === "US" && recordPlayers && (
						<SelectField
							label={t("coach.live.scorer")}
							value={scorer}
							nullable
							nullLabel={t("coach.stats.noScorer")}
							options={players.map((p) => ({ value: p.id, label: playerLabel(p) }))}
							onChange={setScorer}
						/>
					)}
					<div className="flex flex-wrap items-end gap-3">
						<ChipGroup<"1" | "2">
							legend={t("coach.stats.half")}
							name="goal-half"
							value={half}
							options={[
								{ value: "1", label: t("coach.live.half1") },
								{ value: "2", label: t("coach.live.half2") },
							]}
							onChange={setHalf}
						/>
						<label htmlFor="goal-minute" className="flex flex-col gap-1 text-sm text-text-light">
							{t("coach.stats.minute")}
							<NumberInput
								id="goal-minute"
								value={minute}
								min={0}
								max={halfMinutes}
								onChange={setMinute}
								className="h-11 w-20 rounded-lg border border-border bg-surface text-center tabular-nums"
							/>
						</label>
					</div>
					<div className="flex justify-end gap-2">
						<Button variant="outline" onClick={() => setAdding(false)} disabled={busy}>
							{t("common.cancel")}
						</Button>
						<Button onClick={() => void add()} loading={busy} loadingText={t("common.saving")}>
							{t("coach.stats.saveGoal")}
						</Button>
					</div>
				</div>
			)}
		</section>
	);
}
