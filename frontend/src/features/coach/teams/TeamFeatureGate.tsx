import { Navigate, Outlet } from "react-router";
import { usePanelBase } from "@/contexts/ReadOnlyContext";
import { hasFullCoachFeatures } from "@/utils/sportRules";
import { useTeamContext } from "./TeamContext";

/** Where a team opens: attendance sits on the calendar, which is all a simple sport has to start from. */
export function TeamHomeRedirect() {
	const { sport } = useTeamContext();
	return <Navigate to={hasFullCoachFeatures(sport) ? "plantel" : "calendario"} replace />;
}

/**
 * Planning, games, physical data and the like exist for futsal and volleyball teams only. A team
 * of another sport that is sent here by an old link or a typed address lands on its calendar.
 */
export function FullFeatureGate() {
	const { teamId, sport } = useTeamContext();
	const base = usePanelBase();
	if (hasFullCoachFeatures(sport)) return <Outlet />;
	return <Navigate to={`${base}/equipas/${teamId}/calendario`} replace />;
}

/**
 * The warm-up and the caderno tático are built from the futsal age rules; a team without them
 * (volleyball, for one) has neither tab, and an old link or typed address lands on its roster.
 */
export function AgeRulesGate() {
	const { teamId, ageRules } = useTeamContext();
	const base = usePanelBase();
	if (ageRules) return <Outlet />;
	return <Navigate to={`${base}/equipas/${teamId}/plantel`} replace />;
}
