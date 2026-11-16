import { useState } from "react";
import { Button } from "@/components/ui/Button";
import { ZoneGrid } from "@/components/ui/ZoneGrid";
import { t } from "@/i18n";
import { DUEL_RESULTS, GK_ACTIONS, type Outcome, POSSESSION_ENDS, SET_PIECES } from "../liveGame";
import { type LivePlayer, playerLabel } from "../livePlayers";
import { MOMENTS, ORIGINS, PASS_BANDS, type PossessionDraft, possessionLines } from "../observer";
import type { NewLine } from "../useLiveGame";
import { OutcomeSheet, PlayerPickerSheet } from "./PickerSheets";

type StepKey = "origin" | "zone" | "moment" | "end" | "endZone" | "athleteId";

const STEPS: readonly StepKey[] = ["origin", "zone", "moment", "end", "endZone", "athleteId"];

type Quick =
	| { kind: "zone"; type: "RECOVERY" | "LOSS" }
	| { kind: "duel"; outcome?: string }
	| { kind: "keeper" }
	| { kind: "piece"; outcome?: string }
	| null;

interface ObserverPanelProps {
	readonly onCourt: readonly LivePlayer[];
	readonly enabled: boolean;
	readonly onRecord: (lines: NewLine[]) => void;
}

const OPTION =
	"min-h-14 w-full cursor-pointer rounded-lg border border-border bg-surface px-3 text-sm font-semibold text-on-surface active:scale-[0.98] disabled:opacity-50";

/** A possession in six taps, with recoveries, losses, duels and the rest one tap away. */
export function ObserverPanel({ onCourt, enabled, onRecord }: ObserverPanelProps) {
	const [draft, setDraft] = useState<PossessionDraft>({});
	const [step, setStep] = useState(0);
	const [quick, setQuick] = useState<Quick>(null);
	const key = STEPS[step] as StepKey;

	const answer = (value: string | number | null) => {
		const next = { ...draft, [key]: value };
		if (key === "athleteId") {
			onRecord(possessionLines(next as PossessionDraft));
			setDraft({});
			setStep(0);
			return;
		}
		setDraft(next as PossessionDraft);
		setStep(step + 1);
	};

	const options: readonly { value: string; label: string }[] =
		key === "origin"
			? ORIGINS.map((value) => ({ value, label: t(`coach.live.possession.${value}`) }))
			: key === "moment"
				? MOMENTS.map((value) => ({ value, label: t(`coach.live.possession.${value}`) }))
				: key === "end"
					? POSSESSION_ENDS.map((value) => ({ value, label: t(`coach.live.outcome.${value}`) }))
					: [];

	const shown = (step: StepKey) => {
		const value = draft[step];
		if (value === undefined || value === null) return "–";
		if (step === "zone" || step === "endZone")
			return t("coach.live.zoneNumber", { zone: String(value) });
		if (step === "athleteId") {
			const player = onCourt.find((p) => p.id === value);
			return player ? playerLabel(player) : "–";
		}
		if (step === "end") return t(`coach.live.outcome.${value as Outcome}`);
		return t(`coach.live.possession.${value as "INTERCECAO"}`);
	};

	const zoneNow = key === "zone" || key === "endZone" || quick?.kind === "zone";
	const pickZone = (zone: number) => {
		if (quick?.kind === "zone") {
			onRecord([{ type: quick.type, team: "US", details: { zone } }]);
			setQuick(null);
		} else if (zoneNow) answer(zone);
	};

	const quickButton = (label: string, onClick: () => void) => (
		<Button variant="outline" disabled={!enabled} onClick={onClick}>
			{label}
		</Button>
	);

	return (
		<section
			aria-label={t("coach.live.observer")}
			className="grid grid-cols-1 gap-3 lg:grid-cols-[180px_minmax(0,1fr)_230px]"
		>
			<ol className="flex gap-1 overflow-x-auto lg:flex-col lg:overflow-visible">
				{STEPS.map((name, index) => (
					<li key={name} className="shrink-0">
						<button
							type="button"
							aria-current={index === step ? "step" : undefined}
							onClick={() => setStep(index)}
							className={`w-full cursor-pointer rounded-lg px-2.5 py-1.5 text-left text-sm ${
								index === step ? "bg-navy-fill text-on-navy-fill" : "bg-surface text-on-surface"
							}`}
						>
							<small className="block text-xs">{t(`coach.live.step.${name}`)}</small>
							{shown(name)}
						</button>
					</li>
				))}
			</ol>
			<div className="min-w-0 space-y-2">
				<p role="status" className="text-base font-semibold text-on-surface">
					{quick?.kind === "zone"
						? t("coach.live.question.quickZone")
						: t(`coach.live.question.${key}`)}
				</p>
				<ZoneGrid
					label={t("coach.live.court")}
					selected={[draft.zone, draft.endZone].filter((z): z is number => z != null)}
					onPick={enabled && zoneNow ? pickZone : undefined}
				/>
				<div className="flex flex-wrap items-center justify-between gap-2">
					<p className="text-sm text-text-light">{t("coach.live.attackDirection")}</p>
					<fieldset className="flex items-center gap-1 border-0 p-0">
						<legend className="sr-only">{t("coach.live.passes")}</legend>
						<span className="text-sm text-text-light">{t("coach.live.passes")}</span>
						{PASS_BANDS.map((band) => (
							<button
								key={band}
								type="button"
								aria-pressed={draft.passes === band}
								onClick={() => setDraft({ ...draft, passes: band })}
								className={`min-h-11 min-w-11 cursor-pointer rounded border text-sm ${
									draft.passes === band
										? "border-navy-fill bg-navy-fill text-on-navy-fill"
										: "border-border bg-surface text-on-surface"
								}`}
							>
								{band}
							</button>
						))}
					</fieldset>
				</div>
			</div>
			<div className="space-y-2">
				{options.map((option) => (
					<button
						key={option.value}
						type="button"
						disabled={!enabled}
						className={OPTION}
						onClick={() => answer(option.value)}
					>
						{option.label}
					</button>
				))}
				{key === "athleteId" && (
					<>
						{onCourt.map((player) => (
							<button
								key={player.id}
								type="button"
								disabled={!enabled}
								className={OPTION}
								onClick={() => answer(player.id)}
							>
								{playerLabel(player)}
							</button>
						))}
						<button
							type="button"
							disabled={!enabled}
							className={OPTION}
							onClick={() => answer(null)}
						>
							{t("coach.live.noPlayer")}
						</button>
					</>
				)}
				<div className="grid grid-cols-2 gap-1.5 border-t border-border pt-2">
					{quickButton(t("coach.live.event.RECOVERY"), () =>
						setQuick({ kind: "zone", type: "RECOVERY" }),
					)}
					{quickButton(t("coach.live.event.LOSS"), () => setQuick({ kind: "zone", type: "LOSS" }))}
					{quickButton(t("coach.live.event.DUEL"), () => setQuick({ kind: "duel" }))}
					{quickButton(t("coach.live.gkActions"), () => setQuick({ kind: "keeper" }))}
					{quickButton(t("coach.live.setPiece"), () => setQuick({ kind: "piece" }))}
					{quickButton(t("coach.live.goalThem"), () => onRecord([{ type: "GOAL", team: "THEM" }]))}
				</div>
			</div>

			{quick?.kind === "duel" && !quick.outcome && (
				<OutcomeSheet
					title={t("coach.live.event.DUEL")}
					options={DUEL_RESULTS.map((value) => ({
						value,
						label: t(`coach.live.outcome.${value}`),
					}))}
					onPick={(outcome) => setQuick({ kind: "duel", outcome })}
					onCancel={() => setQuick(null)}
				/>
			)}
			{quick?.kind === "duel" && quick.outcome && (
				<PlayerPickerSheet
					title={t("coach.live.whichPlayer")}
					players={onCourt}
					onPick={(athleteId) => {
						onRecord([{ type: "DUEL", team: "US", outcome: quick.outcome, athleteId }]);
						setQuick(null);
					}}
					onCancel={() => setQuick(null)}
				/>
			)}
			{quick?.kind === "keeper" && (
				<OutcomeSheet
					title={t("coach.live.gkActions")}
					options={GK_ACTIONS.map((value) => ({
						value,
						label: t(`coach.live.outcome.${value}`),
					}))}
					onPick={(outcome) => {
						onRecord([{ type: "GK_ACTION", team: "US", outcome }]);
						setQuick(null);
					}}
					onCancel={() => setQuick(null)}
				/>
			)}
			{quick?.kind === "piece" && !quick.outcome && (
				<OutcomeSheet
					title={t("coach.live.setPiece")}
					options={SET_PIECES.map((value) => ({
						value,
						label: t(`coach.live.outcome.${value}`),
					}))}
					onPick={(outcome) => setQuick({ kind: "piece", outcome })}
					onCancel={() => setQuick(null)}
				/>
			)}
			{quick?.kind === "piece" && quick.outcome && (
				<OutcomeSheet
					title={t("coach.live.pieceResult")}
					options={[
						{ value: "yes", label: t("coach.live.pieceShot") },
						{ value: "no", label: t("coach.live.pieceNothing") },
					]}
					onPick={(answer) => {
						onRecord([
							{
								type: "SET_PIECE",
								team: "US",
								outcome: quick.outcome,
								details: { success: answer === "yes" },
							},
						]);
						setQuick(null);
					}}
					onCancel={() => setQuick(null)}
				/>
			)}
		</section>
	);
}
