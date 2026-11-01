import { WarmupEditor } from "../components/WarmupEditor";
import { useGame } from "./GameContext";
import { useTeamContext } from "./TeamContext";

/**
 * The warm-up of this one game. It starts as the team's; saving makes a version that belongs to
 * this game only, and the team's stays as it was.
 */
export function GameWarmupPage() {
	const { teamId } = useTeamContext();
	const { event } = useGame();
	return <WarmupEditor teamId={teamId} eventId={event.id} game={event} />;
}
