import { useState } from "react";
import type { AnalysisMode } from "@/api/coachCalendar";
import { t } from "@/i18n";
import {
	CORNER_SIDES,
	GOAL_TYPES,
	type LiveEventType,
	type Outcome,
	SHOT_OUTCOMES_ADVANCED,
	SHOT_OUTCOMES_SIMPLE,
	type Team,
	TRANSITIONS,
} from "../liveGame";
import type { LivePlayer } from "../livePlayers";
import type { NewLine } from "../useLiveGame";
import { OutcomeSheet, PlayerPickerSheet } from "./PickerSheets";

/** Events that name one of our players when players are recorded. */
const PLAYER_EVENTS: readonly LiveEventType[] = ["GOAL", "FOUL", "YELLOW", "RED"];

const BASE_EVENTS: readonly LiveEventType[] = [
	"GOAL",
	"SHOT",
	"CORNER",
	"FOUL",
	"YELLOW",
	"RED",
	"GK_THROW",
	"TIMEOUT",
];

const ICONS: Partial<Record<LiveEventType, string>> = {
	GOAL: "sports_soccer",
	SHOT: "target",
	CORNER: "flag",
	FOUL: "front_hand",
	YELLOW: "style",
	RED: "style",
	GK_THROW: "sports_handball",
	TIMEOUT: "timer",
	TRANSITION: "bolt",
	GK_ADVANCED_START: "person_add",
	GK_ADVANCED_END: "person_remove",
};

function outcomesFor(type: LiveEventType, mode: AnalysisMode): readonly Outcome[] {
	switch (type) {
		case "GOAL":
			return GOAL_TYPES;
		case "SHOT":
			return mode === "ADVANCED" ? SHOT_OUTCOMES_ADVANCED : SHOT_OUTCOMES_SIMPLE;
		case "CORNER":
			return CORNER_SIDES;
		case "TRANSITION":
			return TRANSITIONS;
		default:
			return [];
	}
}

interface LiveEventPadProps {
	readonly teamName: string;
	readonly opponent: string;
	readonly mode: AnalysisMode;
	readonly recordPlayers: boolean;
	readonly onCourt: readonly LivePlayer[];
	readonly timeoutUsed: (team: Team) => boolean;
	readonly gkAdvancedActive: (team: Team) => boolean;
	/** False on a device that is only watching, or before the game starts. */
	readonly enabled: boolean;
	readonly onRecord: (lines: NewLine[]) => void;
}

type Pending = { type: LiveEventType; outcome: string | null } | null;

/** Pick a team, tap an event, then its outcome and the player when they apply: the old app's flow. */
export function LiveEventPad({
	teamName,
	opponent,
	mode,
	recordPlayers,
	onCourt,
	timeoutUsed,
	gkAdvancedActive,
	enabled,
	onRecord,
}: LiveEventPadProps) {
	const [team, setTeam] = useState<Team | null>(null);
	const [notice, setNotice] = useState<string | null>(null);
	const [choosingOutcome, setChoosingOutcome] = useState<LiveEventType | null>(null);
	const [choosingPlayer, setChoosingPlayer] = useState<Pending>(null);

	const events: LiveEventType[] = [...BASE_EVENTS];
	if (mode === "ADVANCED")
		events.push(
			"TRANSITION",
			team && gkAdvancedActive(team) ? "GK_ADVANCED_END" : "GK_ADVANCED_START",
		);

	const finish = (type: LiveEventType, outcome: string | null, athleteId: string | null) => {
		if (!team) return;
		onRecord([{ type, team, outcome, athleteId }]);
		setTeam(null);
		setNotice(null);
		setChoosingOutcome(null);
		setChoosingPlayer(null);
	};

	const needsPlayer = (type: LiveEventType, outcome: string | null) =>
		recordPlayers &&
		team === "US" &&
		PLAYER_EVENTS.includes(type) &&
		onCourt.length > 0 &&
		outcome !== "AUTOGOLO";

	const afterOutcome = (type: LiveEventType, outcome: string | null) => {
		if (needsPlayer(type, outcome)) setChoosingPlayer({ type, outcome });
		else finish(type, outcome, null);
	};

	const tap = (type: LiveEventType) => {
		if (!team) {
			setNotice(t("coach.live.selectTeamFirst"));
			return;
		}
		if (type === "TIMEOUT" && timeoutUsed(team)) {
			setNotice(t("coach.live.timeoutBlocked", { team: team === "US" ? teamName : opponent }));
			return;
		}
		setNotice(null);
		if (outcomesFor(type, mode).length > 0) setChoosingOutcome(type);
		else afterOutcome(type, null);
	};

	const label = (type: LiveEventType) => t(`coach.live.event.${type}`);
	const teamButton = (value: Team, name: string) => (
		<button
			type="button"
			aria-pressed={team === value}
			onClick={() => setTeam(value)}
			disabled={!enabled}
			className={`min-h-14 flex-1 cursor-pointer rounded-lg border-2 px-3 text-sm font-bold uppercase tracking-wide transition disabled:cursor-not-allowed disabled:opacity-50 ${
				team === value
					? value === "US"
						? "border-status-success-text bg-status-success-bg text-status-success-text"
						: "border-status-danger-text bg-status-danger-bg text-status-danger-text"
					: "border-border bg-surface text-on-surface"
			}`}
		>
			{name}
		</button>
	);

	return (
		<section aria-label={t("coach.live.events")} className="space-y-3">
			<div className="flex gap-2">
				{teamButton("US", teamName)}
				{teamButton("THEM", opponent)}
			</div>
			<p role="status" className="min-h-5 text-xs text-text-light">
				{notice ?? (team ? "" : t("coach.live.chooseTeam"))}
			</p>
			<div className="grid grid-cols-2 gap-2 sm:grid-cols-3">
				{events.map((type) => (
					<button
						key={type}
						type="button"
						onClick={() => tap(type)}
						disabled={!enabled}
						className="flex min-h-16 cursor-pointer flex-col items-center justify-center gap-1 rounded-xl border border-border bg-surface px-2 text-sm font-medium text-on-surface transition hover:bg-surface-dim active:scale-[0.98] disabled:cursor-not-allowed disabled:opacity-50"
					>
						<span
							className={`material-symbols-outlined text-[24px] ${type === "YELLOW" ? "text-status-warning-text" : ""} ${type === "RED" ? "text-status-danger-text" : ""}`}
							aria-hidden="true"
						>
							{ICONS[type]}
						</span>
						{label(type)}
					</button>
				))}
			</div>

			{choosingOutcome && (
				<OutcomeSheet
					title={label(choosingOutcome)}
					hint={choosingOutcome === "GOAL" ? t("coach.live.ownGoalHint") : undefined}
					options={outcomesFor(choosingOutcome, mode).map((value) => ({
						value,
						label: t(`coach.live.outcome.${value}`),
					}))}
					onPick={(outcome) => {
						const type = choosingOutcome;
						setChoosingOutcome(null);
						afterOutcome(type, outcome);
					}}
					onCancel={() => setChoosingOutcome(null)}
				/>
			)}
			{choosingPlayer && (
				<PlayerPickerSheet
					title={t("coach.live.whichPlayer")}
					players={onCourt}
					onPick={(id) => finish(choosingPlayer.type, choosingPlayer.outcome, id)}
					skipLabel={t("coach.live.noPlayer")}
					onSkip={() => finish(choosingPlayer.type, choosingPlayer.outcome, null)}
					onCancel={() => setChoosingPlayer(null)}
				/>
			)}
		</section>
	);
}
