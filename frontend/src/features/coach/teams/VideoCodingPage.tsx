import { useEffect, useState } from "react";
import { fetchMedia } from "@/api/coachGameExtras";
import { fetchCallUp } from "@/api/coachGames";
import { Field } from "@/components/form/Field";
import { Alert, Button } from "@/components/ui";
import { ChipGroup } from "@/components/ui/ChipGroup";
import { t } from "@/i18n";
import { LiveEventPad } from "../live/components/LiveEventPad";
import { RecentEvents } from "../live/components/LiveSidePanels";
import { ObserverPanel } from "../live/components/ObserverPanel";
import {
	firstHalfSeconds,
	formatClock,
	gkAdvancedActive,
	sortEvents,
	timeoutUsed,
} from "../live/liveGame";
import { type LivePlayer, toLivePlayers } from "../live/livePlayers";
import { formatVideoTime, parseVideoTime } from "../live/seasonStats";
import { type NewLine, useLiveGame } from "../live/useLiveGame";
import { useGame } from "./GameContext";
import { useTeamContext } from "./TeamContext";

type Half = 1 | 2;

/** Adds what was seen on the recording: each line lands at the game's clock for that point of the video. */
export function VideoCodingPage() {
	const { teamId, teamName } = useTeamContext();
	const { event } = useGame();
	const game = event.game;
	const live = useLiveGame({ teamId, gameId: event.id });
	const [players, setPlayers] = useState<LivePlayer[]>([]);
	const [half, setHalf] = useState<Half>(1);
	const [kickoffs, setKickoffs] = useState<Record<Half, string>>({ 1: "", 2: "" });
	const [videoTime, setVideoTime] = useState("");
	const [error, setError] = useState<string | null>(null);

	useEffect(() => {
		fetchCallUp(teamId, event.id)
			.then((callUp) => setPlayers(toLivePlayers(callUp.players)))
			.catch((err) => setError(err instanceof Error ? err.message : t("coach.callUp.errorLoad")));
		fetchMedia(teamId, event.id)
			.then((links) => {
				const kickoff = links.find((l) => l.kickoffOffsetSeconds != null)?.kickoffOffsetSeconds;
				if (kickoff == null) return;
				const halfLength = firstHalfSeconds(sortEvents(live.events), game?.halfMinutes ?? 25);
				setKickoffs({ 1: formatVideoTime(kickoff), 2: formatVideoTime(kickoff + halfLength) });
			})
			.catch(() => undefined);
	}, [teamId, event.id, game?.halfMinutes, live.events]);

	if (!game) return <Alert>{t("coach.team.notFound")}</Alert>;
	if (live.loading) return <p className="text-sm text-text-light">{t("common.loading")}</p>;

	const kickoff = parseVideoTime(kickoffs[half]);
	const now = parseVideoTime(videoTime);
	const second = kickoff != null && now != null && now >= kickoff ? now - kickoff : null;
	const ready = live.holding && second !== null;

	const record = (lines: NewLine[]) => {
		if (second === null) return;
		void live.record(lines.map((line) => ({ ...line, half, second })));
	};

	return (
		<div className="space-y-4">
			{error && <Alert>{error}</Alert>}
			<p className="text-sm text-text-light">{t("coach.video.hint")}</p>
			{!live.holding && (
				<Button onClick={() => void live.acquire(false)}>{t("coach.video.start")}</Button>
			)}
			<div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
				<ChipGroup
					legend={t("coach.video.half")}
					name="video-half"
					value={String(half) as "1" | "2"}
					options={[
						{ value: "1", label: t("coach.live.half1") },
						{ value: "2", label: t("coach.live.half2") },
					]}
					onChange={(value) => setHalf(Number(value) as Half)}
				/>
				<Field
					label={t("coach.video.kickoff")}
					value={kickoffs[half]}
					placeholder="4:30"
					onChange={(value) => setKickoffs({ ...kickoffs, [half]: value })}
				/>
				<Field
					label={t("coach.video.time")}
					value={videoTime}
					placeholder="16:42"
					onChange={setVideoTime}
				/>
			</div>
			<p role="status" className="text-sm font-semibold text-on-surface">
				{second === null
					? t("coach.video.needTime")
					: t("coach.video.gameClock", { time: formatClock(second) })}
			</p>
			{game.analysisMode === "ADVANCED" ? (
				<ObserverPanel onCourt={players} enabled={ready} onRecord={record} />
			) : (
				<LiveEventPad
					teamName={teamName}
					opponent={game.opponent}
					mode={game.analysisMode}
					recordPlayers={game.recordPlayers}
					onCourt={players}
					timeoutUsed={(team) => timeoutUsed(live.events, half, team)}
					gkAdvancedActive={(team) => gkAdvancedActive(live.events, team)}
					enabled={ready}
					onRecord={record}
				/>
			)}
			<RecentEvents
				events={live.events}
				players={players}
				teamName={teamName}
				opponent={game.opponent}
				enabled={live.holding}
				onUndo={() => void live.undoLast()}
			/>
		</div>
	);
}
