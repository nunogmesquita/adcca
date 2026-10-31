import { useAuth } from "@/auth/AuthContext";
import { Badge, Button } from "@/components/ui";
import { t } from "@/i18n";
import { lisbonParts } from "../../calendar/calendarDates";
import type { GameSnapshot } from "../liveSnapshot";
import { shouldAddToHomeScreen } from "../offlineApp";

function Item({ done, label }: Readonly<{ done: boolean; label: string }>) {
	return (
		<li className="flex items-start gap-2 text-sm text-on-surface">
			<span
				className={`material-symbols-outlined text-[18px] ${done ? "text-status-success-text" : "text-text-light"}`}
				aria-hidden="true"
			>
				{done ? "check_circle" : "schedule"}
			</span>
			{label}
		</li>
	);
}

interface OfflineReadyPanelProps {
	readonly snapshot: GameSnapshot | null;
	readonly appSaved: boolean;
	readonly saving: boolean;
	readonly ready: boolean;
	readonly onRefresh: () => void;
}

/** What is saved on this device for this game, checked before leaving for a venue with no signal. */
export function OfflineReadyPanel({
	snapshot,
	appSaved,
	saving,
	ready,
	onRefresh,
}: OfflineReadyPanelProps) {
	const { user } = useAuth();
	const until = user?.sessionEndsAt
		? lisbonParts(new Date(user.sessionEndsAt).toISOString()).time.replace(":", "h")
		: null;
	return (
		<details className="rounded-xl border border-border bg-surface">
			<summary className="flex min-h-12 cursor-pointer flex-wrap items-center gap-2 px-4 py-2 text-sm font-medium text-on-surface">
				{t("coach.live.offline.title")}
				<Badge variant={ready ? "green" : "amber"}>
					<span role="status">
						{ready ? t("coach.live.offline.ready") : t("coach.live.offline.notReady")}
					</span>
				</Badge>
			</summary>
			<div className="space-y-3 border-t border-border p-4">
				<ul className="space-y-2">
					<Item done={appSaved} label={t("coach.live.offline.app")} />
					<Item
						done={snapshot !== null}
						label={t("coach.live.offline.callUp", {
							count: String(snapshot?.players.length ?? 0),
						})}
					/>
					<Item done={snapshot !== null} label={t("coach.live.offline.gameData")} />
					{until && <Item done={false} label={t("coach.live.offline.session", { time: until })} />}
				</ul>
				{shouldAddToHomeScreen() && (
					<p className="text-xs text-text-light">{t("coach.live.offline.homeScreen")}</p>
				)}
				<Button variant="outline" onClick={onRefresh} disabled={saving}>
					{t("coach.live.offline.refresh")}
				</Button>
			</div>
		</details>
	);
}
