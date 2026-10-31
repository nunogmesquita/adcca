import { Button } from "@/components/ui/Button";
import { Meter } from "@/components/ui/Meter";
import { t } from "@/i18n";
import type { LivePlayer } from "../livePlayers";
import type { RefusedLine } from "../liveQueue";
import { describeLine } from "./LiveSidePanels";

/** How far a long send has got, once the connection is back. */
export function SendProgress({ sent, total }: Readonly<{ sent: number; total: number }>) {
	const label = t("coach.live.sending", { sent: String(sent), total: String(total) });
	return (
		<section className="space-y-2 rounded-xl border border-border bg-surface p-4">
			<p role="status" className="text-sm font-semibold text-on-surface">
				{label}
			</p>
			<Meter value={sent / total} label={label} />
			<p className="text-xs text-text-light">{t("coach.live.sendingHint")}</p>
		</section>
	);
}

interface RefusedLinesProps {
	readonly refused: readonly RefusedLine[];
	readonly players: readonly LivePlayer[];
	readonly teamName: string;
	readonly opponent: string;
	readonly onDismiss: (lineId: string) => void;
}

/** Each line the server would not take and why, so nothing goes missing without a word. */
export function RefusedLines({
	refused,
	players,
	teamName,
	opponent,
	onDismiss,
}: RefusedLinesProps) {
	if (refused.length === 0) return null;
	return (
		<section
			aria-label={t("coach.live.refusedTitle")}
			className="space-y-2 rounded-xl border border-border bg-surface p-4"
		>
			<h3 className="text-sm font-semibold text-on-surface">{t("coach.live.refusedTitle")}</h3>
			<p className="text-xs text-text-light">{t("coach.live.refusedHint")}</p>
			<ul className="space-y-2">
				{refused.map(({ line, message }) => (
					<li key={line.id} className="flex items-center justify-between gap-3 text-sm">
						<span className="min-w-0">
							<span className="block text-on-surface">
								{describeLine(line, players, teamName, opponent)}
							</span>
							<span className="block text-xs text-status-danger-text">{message}</span>
						</span>
						<Button variant="outline" onClick={() => onDismiss(line.id)}>
							{t("coach.live.refusedDismiss")}
						</Button>
					</li>
				))}
			</ul>
		</section>
	);
}
