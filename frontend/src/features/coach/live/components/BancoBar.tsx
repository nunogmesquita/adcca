import { useState } from "react";
import { Icon } from "@/components/ui";
import { t } from "@/i18n";
import {
	CORNER_SIDES,
	FOULS_BEFORE_NO_WALL,
	foulLevel,
	GOAL_TYPES,
	outcomesFor,
	SET_PIECES,
	type Team,
	TRANSITIONS,
} from "../liveGame";
import type { LivePlayer } from "../livePlayers";
import type { NewLine } from "../useLiveGame";
import { OutcomeSheet, PlayerPickerSheet } from "./PickerSheets";

type Flow =
	| { step: "goal-scorer" }
	| { step: "goal-type"; goal: NewLine }
	| { step: "shot-team" }
	| { step: "shot-outcome"; team: Team }
	| { step: "shot-player"; outcome: string }
	| { step: "piece-team" }
	| { step: "piece-kind"; team: Team }
	| { step: "corner-side"; team: Team }
	| { step: "foul-team" }
	| { step: "foul-player" }
	| { step: "card-team" }
	| { step: "card-colour"; team: Team }
	| { step: "card-player"; colour: "YELLOW" | "RED" }
	| { step: "injury-player" }
	| { step: "throw-team" }
	| { step: "timeout-team" }
	| { step: "transition-team" }
	| { step: "transition-kind"; team: Team }
	| { step: "five-team" };

interface BancoBarProps {
	readonly teamName: string;
	readonly opponent: string;
	readonly onCourt: readonly LivePlayer[];
	/** Our bench, so a player hurt off court can be tagged too. Left out: only those on court. */
	readonly bench?: readonly LivePlayer[];
	/** Whether players are recorded: an injury names one, so it needs them. */
	readonly injuries?: boolean;
	readonly enabled: boolean;
	readonly onRecord: (lines: NewLine[]) => void;
	/** One timeout per team and half. */
	readonly timeoutUsed: (team: Team) => boolean;
	/** Whether a team is playing 5x4 with its keeper up, so the button ends it. */
	readonly gkAdvancedActive: (team: Team) => boolean;
	/** Timeouts are only asked for while a half is being played. */
	readonly timeoutOpen?: boolean;
	/** Our fouls in this half: the button counts them up to the limit. */
	readonly ourFouls: number;
}

const BUTTON =
	"flex min-h-16 cursor-pointer flex-col items-center justify-center gap-1 border px-2 text-sm font-semibold active:scale-[0.98] disabled:cursor-not-allowed disabled:opacity-50";
const PLAIN = "border-border bg-surface text-on-surface";
/** The fouls button warns one short of the limit and turns red at it. */
const FOUL_COLOURS = {
	ok: PLAIN,
	warning: "border-status-warning-text bg-status-warning-bg text-status-warning-text",
	limit: "border-status-danger-text bg-status-danger-bg text-status-danger-text",
} as const;

/**
 * Every event, beside the court. Our goal asks who scored (or an own goal); either team's then asks how
 * it came, which can wait for later. The rest asks only what it needs.
 */
export function BancoBar({
	teamName,
	opponent,
	onCourt,
	bench = [],
	injuries = false,
	enabled,
	onRecord,
	timeoutUsed,
	gkAdvancedActive,
	ourFouls,
	timeoutOpen = true,
}: BancoBarProps) {
	const [flow, setFlow] = useState<Flow | null>(null);
	const [notice, setNotice] = useState<string | null>(null);
	const close = () => setFlow(null);
	const record = (line: NewLine) => {
		onRecord([line]);
		setNotice(null);
		close();
	};

	const teams = [
		{ value: "US" as Team, label: teamName },
		{ value: "THEM" as Team, label: opponent },
	];
	const teamSheet = (title: string, next: (team: Team) => void) => (
		<OutcomeSheet
			title={title}
			options={teams}
			onPick={(team) => next(team as Team)}
			onCancel={close}
		/>
	);

	const button = (
		icon: string,
		label: string,
		onClick: () => void,
		colours: string = PLAIN,
		open = true,
	) => (
		<button
			key={label}
			type="button"
			disabled={!enabled || !open}
			onClick={onClick}
			className={`${BUTTON} ${colours}`}
		>
			<Icon name={icon} size={24} />
			{label}
		</button>
	);

	return (
		<section
			aria-label={t("coach.live.register")}
			className="grid grid-cols-3 gap-2 md:grid-cols-2"
		>
			{button("sports_soccer", t("coach.live.goalUs"), () =>
				onCourt.length > 0
					? setFlow({ step: "goal-scorer" })
					: setFlow({ step: "goal-type", goal: { type: "GOAL", team: "US" } }),
			)}
			{button("sports_score", t("coach.live.goalThem"), () =>
				setFlow({ step: "goal-type", goal: { type: "GOAL", team: "THEM" } }),
			)}
			{button("target", t("coach.live.event.SHOT"), () => setFlow({ step: "shot-team" }))}
			{button("flag", t("coach.live.setPiece"), () => setFlow({ step: "piece-team" }))}
			{button(
				"front_hand",
				t("coach.live.foulsButton", {
					count: String(ourFouls),
					limit: String(FOULS_BEFORE_NO_WALL),
				}),
				() => setFlow({ step: "foul-team" }),
				FOUL_COLOURS[foulLevel(ourFouls)],
			)}
			{button("style", t("coach.live.card"), () => setFlow({ step: "card-team" }))}
			{button(
				"timer",
				t("coach.live.event.TIMEOUT"),
				() => setFlow({ step: "timeout-team" }),
				PLAIN,
				timeoutOpen,
			)}
			{button("bolt", t("coach.live.event.TRANSITION"), () => setFlow({ step: "transition-team" }))}
			{button("sports_handball", t("coach.live.event.GK_THROW"), () =>
				setFlow({ step: "throw-team" }),
			)}
			{button("person_add", t("coach.live.fiveFour"), () => setFlow({ step: "five-team" }))}
			{notice && (
				<p role="status" className="col-span-3 text-sm text-status-danger-text md:col-span-2">
					{notice}
				</p>
			)}

			{flow?.step === "goal-scorer" && (
				<PlayerPickerSheet
					title={t("coach.live.whoScored")}
					players={onCourt}
					onPick={(athleteId) =>
						setFlow({ step: "goal-type", goal: { type: "GOAL", team: "US", athleteId } })
					}
					extras={[
						{
							label: t("coach.live.outcome.AUTOGOLO"),
							onPick: () => record({ type: "GOAL", team: "US", outcome: "AUTOGOLO" }),
						},
					]}
					skipLabel={t("coach.live.noScorer")}
					onSkip={() => setFlow({ step: "goal-type", goal: { type: "GOAL", team: "US" } })}
					onCancel={close}
				/>
			)}
			{flow?.step === "goal-type" && (
				<OutcomeSheet
					title={t("coach.live.goalType")}
					// A goal with a scorer of ours is not an own goal.
					options={GOAL_TYPES.filter((v) => v !== "AUTOGOLO" || !flow.goal.athleteId).map(
						(value) => ({ value, label: t(`coach.live.outcome.${value}`) }),
					)}
					onPick={(outcome) => record({ ...flow.goal, outcome })}
					skipLabel={t("coach.live.goalTypeLater")}
					onSkip={() => record(flow.goal)}
					onCancel={close}
				/>
			)}
			{flow?.step === "timeout-team" &&
				teamSheet(t("coach.live.event.TIMEOUT"), (team) => {
					if (timeoutUsed(team)) {
						close();
						setNotice(
							t("coach.live.timeoutBlocked", { team: team === "US" ? teamName : opponent }),
						);
					} else record({ type: "TIMEOUT", team });
				})}
			{flow?.step === "throw-team" &&
				teamSheet(t("coach.live.event.GK_THROW"), (team) => record({ type: "GK_THROW", team }))}
			{flow?.step === "transition-team" &&
				teamSheet(t("coach.live.event.TRANSITION"), (team) =>
					setFlow({ step: "transition-kind", team }),
				)}
			{flow?.step === "transition-kind" && (
				<OutcomeSheet
					title={t("coach.live.event.TRANSITION")}
					options={TRANSITIONS.map((value) => ({
						value,
						label: t(`coach.live.outcome.${value}`),
					}))}
					onPick={(outcome) => record({ type: "TRANSITION", team: flow.team, outcome })}
					onCancel={close}
				/>
			)}
			{flow?.step === "five-team" &&
				teamSheet(t("coach.live.fiveFour"), (team) =>
					record({ type: gkAdvancedActive(team) ? "GK_ADVANCED_END" : "GK_ADVANCED_START", team }),
				)}

			{flow?.step === "shot-team" &&
				teamSheet(t("coach.live.event.SHOT"), (team) => setFlow({ step: "shot-outcome", team }))}
			{flow?.step === "shot-outcome" && (
				<OutcomeSheet
					title={t("coach.live.event.SHOT")}
					options={outcomesFor("SHOT").map((value) => ({
						value,
						label: t(`coach.live.outcome.${value}`),
					}))}
					onPick={(outcome) =>
						flow.team === "US" && onCourt.length > 0
							? setFlow({ step: "shot-player", outcome })
							: record({ type: "SHOT", team: flow.team, outcome })
					}
					onCancel={close}
				/>
			)}
			{flow?.step === "shot-player" && (
				<PlayerPickerSheet
					title={t("coach.live.whoShot")}
					players={onCourt}
					onPick={(athleteId) =>
						record({ type: "SHOT", team: "US", outcome: flow.outcome, athleteId })
					}
					skipLabel={t("coach.live.noPlayer")}
					onSkip={() => record({ type: "SHOT", team: "US", outcome: flow.outcome })}
					onCancel={close}
				/>
			)}
			{flow?.step === "piece-team" &&
				teamSheet(t("coach.live.setPiece"), (team) => setFlow({ step: "piece-kind", team }))}
			{flow?.step === "piece-kind" && (
				<OutcomeSheet
					title={t("coach.live.setPiece")}
					options={[
						{ value: "CORNER", label: t("coach.live.event.CORNER") },
						...SET_PIECES.map((value) => ({ value, label: t(`coach.live.outcome.${value}`) })),
					]}
					onPick={(outcome) =>
						outcome === "CORNER"
							? setFlow({ step: "corner-side", team: flow.team })
							: record({ type: "SET_PIECE", team: flow.team, outcome })
					}
					onCancel={close}
				/>
			)}
			{flow?.step === "corner-side" && (
				<OutcomeSheet
					title={t("coach.live.event.CORNER")}
					options={CORNER_SIDES.map((value) => ({
						value,
						label: t(`coach.live.outcome.${value}`),
					}))}
					onPick={(outcome) => record({ type: "CORNER", team: flow.team, outcome })}
					onCancel={close}
				/>
			)}
			{flow?.step === "foul-team" &&
				teamSheet(t("coach.live.event.FOUL"), (team) =>
					team === "US" && onCourt.length > 0
						? setFlow({ step: "foul-player" })
						: record({ type: "FOUL", team }),
				)}
			{flow?.step === "foul-player" && (
				<PlayerPickerSheet
					title={t("coach.live.whichPlayer")}
					players={onCourt}
					onPick={(athleteId) => record({ type: "FOUL", team: "US", athleteId })}
					skipLabel={t("coach.live.noPlayer")}
					onSkip={() => record({ type: "FOUL", team: "US" })}
					onCancel={close}
				/>
			)}
			{flow?.step === "card-team" &&
				teamSheet(t("coach.live.card"), (team) => setFlow({ step: "card-colour", team }))}
			{flow?.step === "card-colour" && (
				<OutcomeSheet
					title={t("coach.live.card")}
					options={[
						{ value: "YELLOW", label: t("coach.live.event.YELLOW") },
						{ value: "RED", label: t("coach.live.event.RED") },
						...(flow.team === "US" && injuries
							? [{ value: "INJURY", label: t("coach.live.event.INJURY") }]
							: []),
					]}
					onPick={(colour) => {
						if (colour === "INJURY") setFlow({ step: "injury-player" });
						else if (flow.team === "US" && onCourt.length > 0)
							setFlow({ step: "card-player", colour: colour as "YELLOW" | "RED" });
						else record({ type: colour as "YELLOW" | "RED", team: flow.team });
					}}
					onCancel={close}
				/>
			)}
			{flow?.step === "card-player" && (
				<PlayerPickerSheet
					title={t("coach.live.whichPlayer")}
					players={onCourt}
					onPick={(athleteId) => record({ type: flow.colour, team: "US", athleteId })}
					skipLabel={t("coach.live.noPlayer")}
					onSkip={() => record({ type: flow.colour, team: "US" })}
					onCancel={close}
				/>
			)}
			{flow?.step === "injury-player" && (
				<PlayerPickerSheet
					title={t("coach.live.whoGotHurt")}
					players={[...onCourt, ...bench]}
					onPick={(athleteId) => record({ type: "INJURY", athleteId })}
					onCancel={close}
				/>
			)}
		</section>
	);
}
