import type { ReactNode } from "react";
import { Navigate, Outlet, useOutletContext } from "react-router";
import type { TeamFeatures } from "@/api/teams";
import { usePanelBase } from "@/contexts/ReadOnlyContext";
import { coachIsSimple, coachSports } from "@/utils/sportRules";
import { useCoachProfile } from "../profile/CoachProfileContext";
import { useTeamContext, useTeamFeatures } from "./TeamContext";

/**
 * Where a team opens: Futsal and Voleibol on their plans, at the week in progress (the microciclo);
 * the other sports on Presenças, at the latest training.
 */
export function TeamHomeRedirect() {
	return <Navigate to={useTeamFeatures().full ? "planos/microciclo" : "presencas"} replace />;
}

/**
 * One address with two pages: the whole portal's (Futsal and Voleibol) and the simple one of the
 * other sports, which may also just send an old address to where it lives now.
 */
export function ByTeamKind({ full, simple }: Readonly<{ full: ReactNode; simple: ReactNode }>) {
	return useTeamFeatures().full ? full : simple;
}

/**
 * Opens its routes only for a team that has what `need` asks of its features. A team without it
 * that is sent here by an old link or a typed address lands on its first tab, or on the game's
 * call-up for a game page (`inGame`).
 */
export function FeatureGate({
	need,
	inGame = false,
}: Readonly<{ need: (features: TeamFeatures) => boolean; inGame?: boolean }>) {
	const { teamId } = useTeamContext();
	const features = useTeamFeatures();
	const base = usePanelBase();
	// An Outlet without a context hides the parent's, so hand on what the layout above gave this gate.
	const context = useOutletContext();
	if (need(features)) return <Outlet context={context} />;
	// The gate has no path of its own, so a relative link lands beside it, under the game.
	if (inGame) return <Navigate to="convocatoria" replace />;
	return (
		<Navigate to={`${base}/equipas/${teamId}/${features.full ? "planos" : "presencas"}`} replace />
	);
}

/**
 * Opens the exercise library and the documents only to coaches of a sport that plans trainings;
 * the menu hides them from the others, and a typed address sends those back to the dashboard.
 */
export function FullCoachGate() {
	const { profile } = useCoachProfile();
	const base = usePanelBase();
	if (coachIsSimple(coachSports(profile))) return <Navigate to={base} replace />;
	return <Outlet />;
}
