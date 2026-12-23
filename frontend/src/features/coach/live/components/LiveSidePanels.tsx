import { useState } from "react";
import { Avatar } from "@/components/ui/Avatar";
import { Badge } from "@/components/ui/Badge";
import { Button } from "@/components/ui/Button";
import { t } from "@/i18n";
import { positionLabel } from "@/utils/playerPosition";
import { isClockEvent, type LiveEvent } from "../liveGame";
import { isKeeper, type LivePlayer, playerLabel } from "../livePlayers";
import type { SyncState } from "../useLiveGame";
import { PlayerPickerSheet } from "./PickerSheets";
import { PlayerFace } from "./PlayerFace";

const TILE =
	"flex min-h-14 cursor-pointer items-center gap-3 rounded-lg border border-border bg-surface px-3 py-2 text-start text-base font-medium text-on-surface transition hover:bg-surface-dim active:scale-[0.98]";

interface LineupSetupProps {
	readonly players: readonly LivePlayer[];
	/** The five, the goalkeeper first. */
	readonly onConfirm: (starterIds: string[]) => void;
	readonly disabled?: boolean;
	/** Why the five cannot be confirmed here, e.g. another device is recording. */
	readonly blockedReason?: string | null;
}

/**
 * Before kickoff: tap exactly five starters from the call-up. The goalkeeper is whoever plays in
 * goal on their record; when the five hold none or several, the coach says who, for this game only.
 */
export function LineupSetup({
	players,
	onConfirm,
	disabled = false,
	blockedReason = null,
}: LineupSetupProps) {
	const [chosen, setChosen] = useState<string[]>([]);
	const [askKeeper, setAskKeeper] = useState(false);
	const toggle = (id: string) =>
		setChosen((c) => (c.includes(id) ? c.filter((x) => x !== id) : c.length < 5 ? [...c, id] : c));
	const five = chosen.flatMap((id) => players.filter((p) => p.id === id));
	const withKeeper = (keeperId: string) => [keeperId, ...chosen.filter((id) => id !== keeperId)];
	const confirm = () => {
		const keepers = five.filter(isKeeper);
		if (keepers.length === 1 && keepers[0]) onConfirm(withKeeper(keepers[0].id));
		else setAskKeeper(true);
	};

	return (
		<section
			aria-label={t("coach.live.lineupTitle")}
			className="space-y-3 rounded-xl border border-border bg-surface p-4"
		>
			<h3 className="text-base font-semibold text-on-surface">{t("coach.live.lineupTitle")}</h3>
			<div className="grid grid-cols-1 gap-2 sm:grid-cols-2 lg:grid-cols-3">
				{players.map((p) => (
					<button
						key={p.id}
						type="button"
						aria-pressed={chosen.includes(p.id)}
						aria-label={playerLabel(p)}
						onClick={() => toggle(p.id)}
						className={`${TILE} ${chosen.includes(p.id) ? "border-navy-fill bg-navy-fill text-on-navy-fill" : ""}`}
					>
						<Avatar initial={p.name.charAt(0)} photoUrl={p.photoUrl} alt="" size="xs" />
						<span className="min-w-0 flex-1">
							<span className="block truncate">{playerLabel(p)}</span>
							{p.position && (
								<span className="block text-xs font-normal opacity-80">
									{positionLabel(p.position)}
								</span>
							)}
						</span>
					</button>
				))}
			</div>
			<div className="flex flex-wrap items-center justify-between gap-3">
				<p role="status" className="text-sm text-text-light">
					{blockedReason ?? t("coach.live.lineupCount", { count: String(chosen.length) })}
				</p>
				<Button disabled={disabled || chosen.length !== 5} onClick={confirm}>
					{t("coach.live.lineupConfirm")}
				</Button>
			</div>
			{askKeeper && (
				<PlayerPickerSheet
					title={t("coach.live.whoIsKeeper")}
					players={five}
					onPick={(id) => {
						setAskKeeper(false);
						onConfirm(withKeeper(id));
					}}
					onCancel={() => setAskKeeper(false)}
				/>
			)}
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
	else if (e.type === "GOAL") parts.push(`(${t("coach.live.toComplete")})`);
	if (e.details?.tactic) parts.push(e.details.tactic);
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
	const byId = new Map(players.map((p) => [p.id, p]));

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
				{lines.map((e) => {
					const faces = [e.athleteId, e.athleteInId].flatMap((id) => {
						const p = id ? byId.get(id) : undefined;
						return p ? [p] : [];
					});
					return (
						<li
							key={e.id}
							className="flex items-center gap-1.5 rounded bg-surface-container px-2 py-1 text-xs text-on-surface"
						>
							{faces.map((p) => (
								<PlayerFace key={p.id} player={p} size="xxs" />
							))}
							<span className="min-w-0">{describeLine(e, players, teamName, opponent)}</span>
						</li>
					);
				})}
			</ol>
		</section>
	);
}
