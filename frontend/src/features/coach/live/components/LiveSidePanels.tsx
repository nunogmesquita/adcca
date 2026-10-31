import { useState } from "react";
import { Badge } from "@/components/ui/Badge";
import { Button } from "@/components/ui/Button";
import { t } from "@/i18n";
import { isClockEvent, type LiveEvent } from "../liveGame";
import { type LivePlayer, playerLabel } from "../livePlayers";
import type { SyncState } from "../useLiveGame";

const TILE =
	"flex min-h-14 cursor-pointer items-center justify-center rounded-lg border border-border bg-surface px-3 text-base font-medium text-on-surface transition hover:bg-surface-dim active:scale-[0.98]";

interface LineupSetupProps {
	readonly players: readonly LivePlayer[];
	readonly onConfirm: (starterIds: string[]) => void;
	readonly disabled?: boolean;
}

/** Before kickoff: tap exactly five starters from the call-up. */
export function LineupSetup({ players, onConfirm, disabled = false }: LineupSetupProps) {
	const [chosen, setChosen] = useState<string[]>([]);
	const toggle = (id: string) =>
		setChosen((c) => (c.includes(id) ? c.filter((x) => x !== id) : c.length < 5 ? [...c, id] : c));

	return (
		<section
			aria-label={t("coach.live.lineupTitle")}
			className="space-y-3 rounded-xl border border-border bg-surface p-4"
		>
			<div>
				<h3 className="text-base font-semibold text-on-surface">{t("coach.live.lineupTitle")}</h3>
				<p className="text-xs text-text-light">{t("coach.live.lineupHint")}</p>
			</div>
			<div className="grid grid-cols-2 gap-2 sm:grid-cols-3">
				{players.map((p) => (
					<button
						key={p.id}
						type="button"
						aria-pressed={chosen.includes(p.id)}
						onClick={() => toggle(p.id)}
						className={`${TILE} ${chosen.includes(p.id) ? "border-primary bg-primary/10 text-primary" : ""}`}
					>
						{playerLabel(p)}
					</button>
				))}
			</div>
			<div className="flex items-center justify-between gap-3">
				<p role="status" className="text-sm text-text-light">
					{t("coach.live.lineupCount", { count: String(chosen.length) })}
				</p>
				<Button disabled={disabled || chosen.length !== 5} onClick={() => onConfirm(chosen)}>
					{t("coach.live.lineupConfirm")}
				</Button>
			</div>
		</section>
	);
}

interface OnCourtPanelProps {
	readonly onCourt: readonly LivePlayer[];
	readonly bench: readonly LivePlayer[];
	readonly sentOff: readonly LivePlayer[];
	readonly enabled: boolean;
	readonly onSubstitute: () => void;
}

/** Who is on court and on the bench, and the way to substitute. */
export function OnCourtPanel({
	onCourt,
	bench,
	sentOff,
	enabled,
	onSubstitute,
}: OnCourtPanelProps) {
	const chips = (players: readonly LivePlayer[], tone: string) => (
		<ul className="flex flex-wrap gap-1.5">
			{players.map((p) => (
				<li key={p.id} className={`rounded-full px-3 py-1 text-xs font-medium ${tone}`}>
					{playerLabel(p)}
				</li>
			))}
		</ul>
	);
	return (
		<section className="space-y-3 rounded-xl border border-border bg-surface p-4">
			<div>
				<h3 className="mb-1.5 text-sm font-semibold text-on-surface">{t("coach.live.onCourt")}</h3>
				{chips(onCourt, "bg-primary/10 text-primary")}
			</div>
			<div>
				<h3 className="mb-1.5 text-sm font-semibold text-text-light">{t("coach.live.bench")}</h3>
				{chips(bench, "bg-surface-container text-on-surface-variant")}
				{sentOff.length > 0 && (
					<div className="mt-2">
						{chips(sentOff, "bg-status-danger-bg text-status-danger-text line-through")}
					</div>
				)}
			</div>
			<Button variant="outline" onClick={onSubstitute} disabled={!enabled || onCourt.length === 0}>
				{t("coach.live.substitution")}
			</Button>
		</section>
	);
}

const SYNC_VARIANT = {
	synced: "green",
	pending: "amber",
	offline: "red",
	lock_lost: "red",
	rejected: "red",
	conflict: "red",
} as const;

/** Whether what has been recorded has reached the server. */
export function SyncBadge({ state, pending }: Readonly<{ state: SyncState; pending: number }>) {
	const label = {
		synced: t("coach.live.syncSynced"),
		pending: t("coach.live.syncPending"),
		offline: t("coach.live.syncOffline", { count: String(pending) }),
		lock_lost: t("coach.live.syncLockLost"),
		rejected: t("coach.live.syncRejected"),
		conflict: t("coach.live.syncConflict"),
	}[state];
	return (
		<Badge variant={SYNC_VARIANT[state]} className="text-xs">
			<span role="status">{label}</span>
		</Badge>
	);
}

/** One line of the log in words: "12' ADCCA Golo (Jogada) · Ana". */
export function describeLine(
	e: LiveEvent,
	players: readonly LivePlayer[],
	teamName: string,
	opponent: string,
): string {
	const names = new Map(players.map((p) => [p.id, p.name]));
	const parts = [
		`${Math.floor(e.second / 60)}'`,
		e.team ? (e.team === "US" ? teamName : opponent) : "",
		t(`coach.live.event.${e.type}`),
	];
	if (e.outcome) parts.push(`(${t(`coach.live.outcome.${e.outcome as "JOGADA"}`)})`);
	if (e.athleteId) parts.push(`· ${names.get(e.athleteId) ?? ""}`);
	if (e.athleteInId) parts.push(`→ ${names.get(e.athleteInId) ?? ""}`);
	return parts.filter(Boolean).join(" ");
}

interface RecentEventsProps {
	readonly events: readonly LiveEvent[];
	readonly players: readonly LivePlayer[];
	readonly teamName: string;
	readonly opponent: string;
	readonly enabled: boolean;
	/** Takes the last line off the log. */
	readonly onUndo: () => void;
	readonly limit?: number;
}

/** The latest things recorded, newest first, with the way to undo the last. */
export function RecentEvents({
	events,
	players,
	teamName,
	opponent,
	enabled,
	onUndo,
	limit = 6,
}: RecentEventsProps) {
	const lines = events
		.filter((e) => !isClockEvent(e.type))
		.sort((a, b) => b.half - a.half || b.second - a.second || b.seq - a.seq)
		.slice(0, limit);

	return (
		<section aria-label={t("coach.live.events")} className="space-y-2">
			<div className="flex items-center justify-between gap-3">
				<p className="text-xs text-text-light">
					{t("coach.live.eventCount", {
						count: String(events.filter((e) => !isClockEvent(e.type)).length),
					})}
				</p>
				<Button variant="outline" onClick={onUndo} disabled={!enabled || lines.length === 0}>
					{t("coach.live.undo")}
				</Button>
			</div>
			<ol className="space-y-1">
				{lines.map((e) => (
					<li key={e.id} className="rounded bg-surface-container px-2 py-1 text-xs text-on-surface">
						{describeLine(e, players, teamName, opponent)}
					</li>
				))}
			</ol>
		</section>
	);
}
