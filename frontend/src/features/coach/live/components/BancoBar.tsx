import { useState } from "react";
import { t } from "@/i18n";
import { CORNER_SIDES, outcomesFor, SET_PIECES, type Team } from "../liveGame";
import type { LivePlayer } from "../livePlayers";
import type { NewLine } from "../useLiveGame";
import { OutcomeSheet, PlayerPickerSheet } from "./PickerSheets";

type Flow =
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
	| { step: "card-player"; colour: "YELLOW" | "RED" };

interface BancoBarProps {
	readonly teamName: string;
	readonly opponent: string;
	readonly mode: "SIMPLE" | "ADVANCED";
	readonly onCourt: readonly LivePlayer[];
	readonly enabled: boolean;
	readonly onRecord: (lines: NewLine[]) => void;
	/** Timeouts, the 5x4 and the rest, kept one tap further. */
	readonly onMore: () => void;
}

const BUTTON =
	"flex min-h-16 cursor-pointer flex-col items-center justify-center gap-1 rounded-lg border border-border bg-surface px-2 text-sm font-semibold text-on-surface active:scale-[0.98] disabled:cursor-not-allowed disabled:opacity-50";

/** The bar beside the court. A goal is one tap, and its detail can wait; the rest asks only what it needs. */
export function BancoBar({
	teamName,
	opponent,
	mode,
	onCourt,
	enabled,
	onRecord,
	onMore,
}: BancoBarProps) {
	const [flow, setFlow] = useState<Flow | null>(null);
	const close = () => setFlow(null);
	const record = (line: NewLine) => {
		onRecord([line]);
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

	const button = (icon: string, label: string, onClick: () => void) => (
		<button key={label} type="button" disabled={!enabled} onClick={onClick} className={BUTTON}>
			<span className="material-symbols-outlined text-[24px]" aria-hidden="true">
				{icon}
			</span>
			{label}
		</button>
	);

	return (
		<section
			aria-label={t("coach.live.register")}
			className="grid grid-cols-3 gap-2 md:grid-cols-2"
		>
			{button("sports_soccer", t("coach.live.goalUs"), () => record({ type: "GOAL", team: "US" }))}
			{button("sports_score", t("coach.live.goalThem"), () =>
				record({ type: "GOAL", team: "THEM" }),
			)}
			{button("target", t("coach.live.event.SHOT"), () => setFlow({ step: "shot-team" }))}
			{button("flag", t("coach.live.setPiece"), () => setFlow({ step: "piece-team" }))}
			{button("front_hand", t("coach.live.event.FOUL"), () => setFlow({ step: "foul-team" }))}
			{button("style", t("coach.live.card"), () => setFlow({ step: "card-team" }))}
			<button
				type="button"
				disabled={!enabled}
				onClick={onMore}
				className={`${BUTTON} col-span-3 min-h-11 md:col-span-2`}
			>
				{t("coach.live.more")}
			</button>

			{flow?.step === "shot-team" &&
				teamSheet(t("coach.live.event.SHOT"), (team) => setFlow({ step: "shot-outcome", team }))}
			{flow?.step === "shot-outcome" && (
				<OutcomeSheet
					title={t("coach.live.event.SHOT")}
					options={outcomesFor("SHOT", mode).map((value) => ({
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
					]}
					onPick={(colour) =>
						flow.team === "US" && onCourt.length > 0
							? setFlow({ step: "card-player", colour: colour as "YELLOW" | "RED" })
							: record({ type: colour as "YELLOW" | "RED", team: flow.team })
					}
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
		</section>
	);
}
