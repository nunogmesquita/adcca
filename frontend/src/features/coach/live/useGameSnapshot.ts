import { useCallback, useEffect, useMemo, useState } from "react";
import type { TeamEvent } from "@/api/coachCalendar";
import { liveStore } from "./liveQueue";
import {
	type GameSnapshot,
	prepareGame,
	pruneSnapshots,
	type SnapshotTeam,
	wantsSnapshot,
} from "./liveSnapshot";
import { isAppSaved, keepStorage } from "./offlineApp";
import { deviceId } from "./useLiveGame";

/** Keeps a game ready to open with no network, saving it each time the game page opens. */
export function useGameSnapshot(
	{ teamId, teamName, sport, level }: SnapshotTeam,
	event: TeamEvent | undefined,
) {
	const store = useMemo(liveStore, []);
	const team = useMemo(
		() => ({ teamId, teamName, sport, level }),
		[teamId, teamName, sport, level],
	);
	const [snapshot, setSnapshot] = useState<GameSnapshot | null>(null);
	const [appSaved, setAppSaved] = useState(false);
	const [saving, setSaving] = useState(false);
	const wanted = Boolean(event) && wantsSnapshot(team, event as TeamEvent, Date.now());

	const refresh = useCallback(async () => {
		if (!event) return;
		setSaving(true);
		await pruneSnapshots(store, Date.now());
		await keepStorage();
		setAppSaved(await isAppSaved());
		try {
			setSnapshot(await prepareGame(store, team, event, deviceId()));
		} catch {
			// No connection: what was saved last time still stands.
			setSnapshot(await store.loadSnapshot(event.id));
		} finally {
			setSaving(false);
		}
	}, [store, team, event]);

	useEffect(() => {
		if (wanted) void refresh();
	}, [wanted, refresh]);

	return { wanted, snapshot, appSaved, saving, ready: appSaved && snapshot !== null, refresh };
}
