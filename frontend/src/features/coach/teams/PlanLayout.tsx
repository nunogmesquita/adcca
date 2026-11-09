import { useMemo, useState } from "react";
import { NavLink, Outlet } from "react-router";
import type { TeamCalendar } from "@/api/coachCalendar";
import type { SeasonPlan } from "@/api/coachPlan";
import { Alert, Button } from "@/components/ui";
import { t } from "@/i18n";
import { todayIso } from "@/utils/dateUtils";
import { A4ExportDialog } from "../components/A4ExportDialog";
import { useTeamCalendar } from "../hooks/useTeamCalendar";
import { seasonLabel } from "../plan/seasonPlan";
import { usePlan } from "../plan/usePlan";
import { planSheets } from "../print/planSheets";
import { useTeamContext, useTeamFeatures } from "./TeamContext";

const VIEWS = [
	{ path: "epoca", key: "viewSeason" },
	{ path: "mes", key: "viewMonth" },
	{ path: "semana", key: "viewWeek" },
] as const;

/** What the three views of the Plano tab share. */
export interface PlanOutlet {
	readonly plan: SeasonPlan;
	readonly calendar: TeamCalendar;
	readonly today: string;
	readonly focus: string;
	readonly setFocus: (day: string) => void;
	readonly reload: () => Promise<void>;
}

/** The Plano tab: Época, Mês and Semana over the same plan and calendar. */
export function PlanLayout() {
	const { teamId, teamName, sport } = useTeamContext();
	const features = useTeamFeatures();
	const [exporting, setExporting] = useState(false);
	const { calendar, error: calendarError, reload: reloadCalendar } = useTeamCalendar(teamId);
	const { plan, error, reload } = usePlan(teamId);
	const today = useMemo(() => todayIso(), []);
	const [focus, setFocus] = useState(today);

	if (error || calendarError) return <Alert>{error ?? calendarError}</Alert>;
	if (!plan || !calendar) return <p className="text-sm text-text-light">{t("common.loading")}</p>;

	const outlet: PlanOutlet = {
		plan,
		calendar,
		today,
		focus,
		setFocus,
		reload: async () => {
			await Promise.all([reload(), reloadCalendar()]);
		},
	};

	return (
		<div className="space-y-3">
			<div className="flex flex-wrap items-center justify-between gap-2">
				<nav aria-label={t("coach.yearPlan.views")} className="inline-flex border border-border">
					{VIEWS.map((view) => (
						<NavLink
							key={view.path}
							to={view.path}
							className={({ isActive }) =>
								`inline-flex min-h-11 items-center px-4 text-sm font-semibold ${
									isActive ? "bg-navy text-white" : "bg-surface text-on-surface"
								}`
							}
						>
							{t(`coach.yearPlan.${view.key}`)}
						</NavLink>
					))}
				</nav>
				<Button variant="outline" onClick={() => setExporting(true)}>
					{t("coach.print.open")}
				</Button>
			</div>
			<Outlet context={outlet} />
			{exporting && (
				<A4ExportDialog
					onClose={() => setExporting(false)}
					sheets={planSheets({
						teamId,
						team: teamName,
						sport,
						season: seasonLabel(calendar.settings),
						plan,
						calendar,
						focus,
						today,
						suggest: features.planning === "REQUIRED",
					})}
				/>
			)}
		</div>
	);
}
