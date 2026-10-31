import { useState } from "react";
import type { GameEffort } from "@/api/coachGameExtras";
import { Alert } from "@/components/ui/Alert";
import { Button } from "@/components/ui/Button";
import { t } from "@/i18n";
import type { LivePlayer } from "../live/livePlayers";

const SCALE = Array.from({ length: 11 }, (_, i) => i);

interface GameEffortPanelProps {
	/** The players who were called up, with the seconds each played. */
	readonly players: readonly { player: LivePlayer; seconds: number }[];
	readonly efforts: readonly GameEffort[];
	/** Called-up players whose effort may not be recorded. */
	readonly withoutConsent: readonly string[];
	/** Saves the efforts; a rejection is shown under the table. */
	readonly onSave: (efforts: GameEffort[]) => Promise<void>;
}

/** After the game: how hard each player found it. The load is that effort times the minutes played. */
export function GameEffortPanel({
	players,
	efforts,
	withoutConsent,
	onSave,
}: GameEffortPanelProps) {
	const [draft, setDraft] = useState<Record<string, number | null>>(() =>
		Object.fromEntries(efforts.map((e) => [e.athleteId, e.rpe])),
	);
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
					const minutes = Math.round(played / 60);
					return [{ athleteId, rpe, minutes: minutes > 0 ? minutes : null }];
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
				<p className="text-xs text-text-light">{t("coach.effort.hint")}</p>
			</div>
			{error && <Alert>{error}</Alert>}
			<div className="overflow-x-auto rounded-lg border border-border">
				<table className="w-full text-justify text-sm">
					<thead className="bg-surface-container text-xs text-text-light">
						<tr>
							<th className="px-3 py-2 font-medium">{t("coach.stats.player")}</th>
							<th className="px-2 py-2 text-center font-medium">{t("coach.effort.minutes")}</th>
							<th className="px-2 py-2 font-medium">{t("coach.effort.effort")}</th>
							<th className="px-2 py-2 text-center font-medium">{t("coach.effort.load")}</th>
						</tr>
					</thead>
					<tbody className="divide-y divide-border">
						{players.map(({ player, seconds }) => {
							const rpe = draft[player.id] ?? null;
							const minutes = Math.round(seconds / 60);
							return (
								<tr key={player.id}>
									<th scope="row" className="px-3 py-2 font-medium text-on-surface">
										{player.jerseyNumber != null ? `${player.jerseyNumber} ` : ""}
										{player.name}
									</th>
									<td className="px-2 py-2 text-center tabular-nums">{minutes || ""}</td>
									<td className="px-2 py-2">
										{withoutConsent.includes(player.id) ? (
											<span className="text-xs text-text-light">{t("coach.effort.noConsent")}</span>
										) : (
											<select
												aria-label={`${t("coach.effort.effort")}: ${player.name}`}
												value={rpe ?? ""}
												onChange={(e) => {
													setSaved(false);
													setDraft({
														...draft,
														[player.id]: e.target.value === "" ? null : Number(e.target.value),
													});
												}}
												className="min-h-10 rounded border border-border bg-surface px-2 text-sm"
											>
												<option value="">—</option>
												{SCALE.map((n) => (
													<option key={n} value={n}>
														{n}
													</option>
												))}
											</select>
										)}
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
				<Button
					onClick={submit}
					loading={saving}
					loadingText={t("common.saving")}
					disabled={saving}
				>
					{t("coach.effort.save")}
				</Button>
			</div>
		</section>
	);
}
