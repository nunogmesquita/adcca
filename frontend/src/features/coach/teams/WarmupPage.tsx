import { WarmupEditor } from "../components/WarmupEditor";
import { useTeamContext } from "./TeamContext";

/** The team's warm-up, which every game follows unless it has its own. */
export function WarmupPage() {
	const { teamId } = useTeamContext();
	return <WarmupEditor teamId={teamId} />;
}
