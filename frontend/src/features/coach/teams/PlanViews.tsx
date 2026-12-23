import { CalendarMonthView, CalendarSeasonView, CalendarWeekView } from "./CalendarViews";
import { PlanMonthPage } from "./PlanMonthPage";
import { PlanSeasonPage } from "./PlanSeasonPage";
import { PlanWeekPage } from "./PlanWeekPage";
import { useTeamFeatures } from "./TeamContext";

/** Macrociclo: the season. Teams that plan see the annual plan, the others their calendar. */
export function MacrocicloPage() {
	return useTeamFeatures().planning !== "NONE" ? <PlanSeasonPage /> : <CalendarSeasonView />;
}

/** Mesociclo: a month. */
export function MesocicloPage() {
	return useTeamFeatures().planning !== "NONE" ? <PlanMonthPage /> : <CalendarMonthView />;
}

/** Microciclo: a week. */
export function MicrocicloPage() {
	return useTeamFeatures().planning !== "NONE" ? <PlanWeekPage /> : <CalendarWeekView />;
}
