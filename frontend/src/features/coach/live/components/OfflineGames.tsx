import { useEffect, useMemo, useState } from "react";
import { Link } from "react-router";
import { Panel } from "@/components/ui";
import { t } from "@/i18n";
import { lisbonParts } from "../../calendar/calendarDates";
import { gameMatchup } from "../../calendar/eventStyle";
import { dayTitle } from "../../components/CalendarAgenda";
import { liveStore } from "../liveQueue";
import { type GameSnapshot, pruneSnapshots } from "../liveSnapshot";

interface SavedGame {
	snapshot: GameSnapshot;
	waiting: number;
}

/** The way into a saved game when the rest of the panel cannot load, and back to it to finish sending. */
export function OfflineGames() {
	const store = useMemo(liveStore, []);
	const [games, setGames] = useState<SavedGame[]>([]);

	useEffect(() => {
		let current = true;
		const load = async () => {
			await pruneSnapshots(store, Date.now());
			const snapshots = await store.listSnapshots();
			const saved = await Promise.all(
				snapshots.map(async (snapshot) => ({
					snapshot,
					waiting:
						(await store.load(snapshot.gameId)).length +
						(await store.loadChanges(snapshot.gameId)).length,
				})),
			);
			if (current) setGames(saved);
		};
		void load();
		return () => {
			current = false;
		};
	}, [store]);

	if (games.length === 0) return null;
	return (
		<Panel title={t("coach.live.offline.savedGames")}>
			<ul className="space-y-1">
				{games.map(({ snapshot, waiting }) => {
					const when = lisbonParts(snapshot.event.startsAt);
					return (
						<li key={snapshot.gameId}>
							<Link
								to={`/treinador/equipas/${snapshot.teamId}/jogos/${snapshot.gameId}/ao-vivo`}
								className="flex min-h-11 flex-wrap items-center gap-x-2 text-sm text-on-surface hover:text-primary"
							>
								<span className="font-medium">
									{snapshot.event.game
										? gameMatchup(snapshot.teamName, snapshot.event.game)
										: snapshot.teamName}
								</span>
								<span className="text-text-light first-letter:uppercase">
									{dayTitle(when.date)} · {when.time}
								</span>
								{waiting > 0 && (
									<span className="text-status-warning-text">
										{t("coach.live.offline.waiting", { count: String(waiting) })}
									</span>
								)}
							</Link>
						</li>
					);
				})}
			</ul>
		</Panel>
	);
}
