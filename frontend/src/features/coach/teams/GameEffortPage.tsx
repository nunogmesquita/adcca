import { useCallback, useEffect, useState } from "react";
import { fetchEfforts, type GameEfforts, saveEfforts } from "@/api/coachGameExtras";
import { fetchCallUp } from "@/api/coachGames";
import { Alert, ButtonLink, EmptyState, LoadingState } from "@/components/ui";
import { t } from "@/i18n";
import { GameEffortPanel } from "../components/GameEffortPanel";
import { type LivePlayer, toLivePlayers } from "../live/livePlayers";
import { useGame } from "./GameContext";
import { useTeamContext } from "./TeamContext";

const MAX_MINUTES = 120;

/** The length of the game in whole minutes, from its start and end, as the default minutes played. */
export function gameMinutes(startsAt: string, endsAt: string): number {
	const minutes = Math.round((Date.parse(endsAt) - Date.parse(startsAt)) / 60_000);
	return Math.max(0, Math.min(minutes, MAX_MINUTES));
}

/**
 * Game effort for a team that does not record games live (volleyball): the coach types each
 * called-up player's effort and minutes, and the game load joins the weekly load.
 */
export function GameEffortPage() {
	const { teamId } = useTeamContext();
	const { event } = useGame();
	const [players, setPlayers] = useState<LivePlayer[] | null>(null);
	const [efforts, setEfforts] = useState<GameEfforts | null>(null);
	const [error, setError] = useState<string | null>(null);

	const load = useCallback(() => {
		Promise.all([
			fetchCallUp(teamId, event.id).then((c) => setPlayers(toLivePlayers(c.players))),
			fetchEfforts(teamId, event.id).then(setEfforts),
		]).catch((err) => setError(err instanceof Error ? err.message : t("coach.effort.error")));
	}, [teamId, event.id]);

	useEffect(load, [load]);

	if (error) return <Alert>{error}</Alert>;
	if (!players || !efforts) return <LoadingState />;
	if (players.length === 0)
		return (
			<EmptyState
				variant="card"
				message={t("coach.effort.empty")}
				action={
					<ButtonLink to="../convocatoria" relative="path" variant="outline">
						{t("coach.effort.toCallUp")}
					</ButtonLink>
				}
			/>
		);

	return (
		<GameEffortPanel
			key={efforts.efforts.length}
			players={players.map((player) => ({ player, seconds: 0 }))}
			efforts={efforts.efforts}
			typedMinutes={gameMinutes(event.startsAt, event.endsAt)}
			onSave={async (next) => setEfforts(await saveEfforts(teamId, event.id, next))}
		/>
	);
}
