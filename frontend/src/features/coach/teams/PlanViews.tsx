import { Navigate } from "react-router";
import { CalendarMonthView, CalendarSeasonView, CalendarWeekView } from "./CalendarViews";
import { PlanMonthPage } from "./PlanMonthPage";
import { PlanSeasonPage } from "./PlanSeasonPage";
import { PlanWeekPage } from "./PlanWeekPage";
import { useTeamFeatures } from "./TeamContext";

/** Macrociclo: the season. Teams that plan see the annual plan; a team with only a calendar, none. */
export function MacrocicloPage() {
	const features = useTeamFeatures();
	if (features.planning !== "NONE") return <PlanSeasonPage />;
	return features.full ? <CalendarSeasonView /> : <Navigate to="../microciclo" replace />;
}

/** Mesociclo: a month. */
export function MesocicloPage() {
	return useTeamFeatures().planning !== "NONE" ? <PlanMonthPage /> : <CalendarMonthView />;
}

/** Microciclo: a week. */
export function MicrocicloPage() {
	return useTeamFeatures().planning !== "NONE" ? <PlanWeekPage /> : <CalendarWeekView />;
}
