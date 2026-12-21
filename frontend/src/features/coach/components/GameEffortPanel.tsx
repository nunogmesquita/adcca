import { useState } from "react";
import type { GameEffort } from "@/api/coachGameExtras";
import { Alert } from "@/components/ui/Alert";
import { Button } from "@/components/ui/Button";
import { useReadOnly } from "@/contexts/ReadOnlyContext";
import { t } from "@/i18n";
import { shortName } from "@/utils/shortName";
import { PlayerFace } from "../live/components/PlayerFace";
import type { LivePlayer } from "../live/livePlayers";
import { LoadInfoTip } from "./LoadInfoTip";

const SCALE = Array.from({ length: 11 }, (_, i) => i);

interface GameEffortPanelProps {
	/** The players who were called up, with the seconds each played. */
	readonly players: readonly { player: LivePlayer; seconds: number }[];
	readonly efforts: readonly GameEffort[];
	/** Saves the efforts; a rejection is shown under the table. */
	readonly onSave: (efforts: GameEffort[]) => Promise<void>;
	/**
	 * For a game not recorded live (volleyball): the coach types the minutes, starting from this
	 * many (the game's length); 0 is a player who did not play.
	 */
	readonly typedMinutes?: number;
}

const MAX_MINUTES = 120;

/** After the game: how hard each player found it. The load is that effort times the minutes played. */
export function GameEffortPanel({ players, efforts, onSave, typedMinutes }: GameEffortPanelProps) {
	const [draft, setDraft] = useState<Record<string, number | null>>(() =>
		Object.fromEntries(efforts.map((e) => [e.athleteId, e.rpe])),
	);
	const [typed, setTyped] = useState<Record<string, string>>(() =>
		Object.fromEntries(
			players.map(({ player }) => {
				const saved = efforts.find((e) => e.athleteId === player.id)?.minutes;
				return [player.id, String(saved ?? typedMinutes ?? "")];
			}),
		),
	);
	const typedMode = typedMinutes !== undefined;
	const readOnly = useReadOnly();
	const minutesOf = (athleteId: string, seconds: number) => {
		if (!typedMode) return Math.round(seconds / 60);
		const n = Number.parseInt(typed[athleteId] ?? "", 10);
		return Number.isNaN(n) ? 0 : Math.min(n, MAX_MINUTES);
	};
	const [saving, setSaving] = useState(false);
	const [saved, setSaved] = useState(false);
	const [error, setError] = useState<string | null>(null);

	const submit = async () => {
		setSaving(true);
		setError(null);
		try {
			await onSave(
				Object.entries(draft).flatMap(([athleteId, rpe]) => {
					if (rpe == null) return [];
					const played = players.find((p) => p.player.id === athleteId)?.seconds ?? 0;
					const minutes = minutesOf(athleteId, played);
					// Typed minutes keep a 0: the coach said the player did not play.
					return [{ athleteId, rpe, minutes: minutes > 0 || typedMode ? minutes : null }];
				}),
			);
			setSaved(true);
		} catch (err) {
			setError(err instanceof Error ? err.message : t("coach.effort.error"));
		} finally {
			setSaving(false);
		}
	};

	return (
		<section aria-label={t("coach.effort.title")} className="space-y-3">
			<div>
				<h3 className="text-sm font-semibold text-on-surface">{t("coach.effort.title")}</h3>
				<p className="text-xs text-text-light">
					{t(typedMode ? "coach.effort.hintTyped" : "coach.effort.hint")}
				</p>
			</div>
			{error && <Alert>{error}</Alert>}
			<div className="overflow-x-auto rounded-lg border border-border">
				<table className="w-full text-start text-sm">
					<thead className="bg-surface-container text-xs text-text-light">
						<tr>
							<th className="px-3 py-2 font-medium">{t("coach.stats.player")}</th>
							<th className="px-2 py-2 text-center font-medium">{t("coach.effort.minutes")}</th>
							<th className="px-2 py-2 font-medium">{t("coach.effort.effort")}</th>
							<th className="px-2 py-2 text-center font-medium">
								<span className="inline-flex items-center gap-1">
									{t("coach.effort.load")}
									<LoadInfoTip />
								</span>
							</th>
						</tr>
					</thead>
					<tbody className="divide-y divide-border">
						{players.map(({ player, seconds }) => {
							const rpe = draft[player.id] ?? null;
							const minutes = minutesOf(player.id, seconds);
							return (
								<tr key={player.id}>
									<th scope="row" className="px-3 py-2 font-medium text-on-surface">
										<span className="flex items-center gap-2">
											<PlayerFace player={player} size="xxs" />
											{player.jerseyNumber != null ? `${player.jerseyNumber} ` : ""}
											{shortName(player.name)}
										</span>
									</th>
									<td className="px-2 py-2 text-center tabular-nums">
										{typedMode ? (
											<input
												type="text"
												inputMode="numeric"
												maxLength={3}
												aria-label={`${t("coach.effort.minutes")}: ${player.name}`}
												value={typed[player.id] ?? ""}
												disabled={readOnly}
												onChange={(e) => {
													setSaved(false);
													setTyped({ ...typed, [player.id]: e.target.value.replace(/\D/g, "") });
												}}
												className="min-h-10 w-16 rounded border border-border bg-surface px-2 text-center text-base md:text-sm"
											/>
										) : (
											minutes || ""
										)}
									</td>
									<td className="px-2 py-2">
										<select
											aria-label={`${t("coach.effort.effort")}: ${player.name}`}
											value={rpe ?? ""}
											disabled={readOnly}
											onChange={(e) => {
												setSaved(false);
												setDraft({
													...draft,
													[player.id]: e.target.value === "" ? null : Number(e.target.value),
												});
											}}
											className="min-h-10 rounded border border-border bg-surface px-2 text-base md:text-sm"
										>
											<option value="">—</option>
											{SCALE.map((n) => (
												<option key={n} value={n}>
													{n}
												</option>
											))}
										</select>
									</td>
									<td className="px-2 py-2 text-center font-semibold tabular-nums">
										{rpe == null || minutes === 0 ? "" : rpe * minutes}
									</td>
								</tr>
							);
						})}
					</tbody>
				</table>
			</div>
			<div className="flex items-center justify-end gap-3">
				{saved && (
					<span role="status" className="text-xs text-text-light">
						{t("coach.effort.saved")}
					</span>
				)}
				{!readOnly && (
					<Button
						onClick={submit}
						loading={saving}
						loadingText={t("common.saving")}
						disabled={saving}
					>
						{t("coach.effort.save")}
					</Button>
				)}
			</div>
		</section>
	);
}
