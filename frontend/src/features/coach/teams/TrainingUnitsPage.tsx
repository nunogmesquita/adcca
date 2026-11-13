import { Alert, EmptyState, LoadingState } from "@/components/ui";
import { usePanelBase } from "@/contexts/ReadOnlyContext";
import { t } from "@/i18n";
import { todayIso } from "@/utils/dateUtils";
import { lisbonParts } from "../calendar/calendarDates";
import { TrainingUnitCard } from "../components/TrainingUnitCard";
import { useTeamCalendar } from "../hooks/useTeamCalendar";
import { useTeamContext } from "./TeamContext";

/** The team's training units (UT): today's and the next ones first, the ones done below, newest first. */
export function TrainingUnitsPage() {
	const { teamId } = useTeamContext();
	const base = usePanelBase();
	const { calendar, loading, error } = useTeamCalendar(teamId);

	if (loading) return <LoadingState />;
	if (error || !calendar) return <Alert>{error ?? t("coach.calendar.errorLoad")}</Alert>;

	const today = todayIso();
	const units = calendar.events.filter((e) => e.type === "TRAINING");
	const upcoming = units.filter((e) => lisbonParts(e.startsAt).date >= today);
	const done = units.filter((e) => lisbonParts(e.startsAt).date < today).reverse();

	return (
		<div className="space-y-6">
			<h2 className="text-lg font-semibold text-on-surface">{t("coach.units.title")}</h2>

			{units.length === 0 && <EmptyState variant="card" message={t("coach.units.empty")} />}

			{[
				{ title: t("coach.units.upcoming"), list: upcoming },
				{ title: t("coach.units.done"), list: done },
			]
				.filter((group) => group.list.length > 0)
				.map((group) => (
					<section key={group.title} aria-label={group.title} className="space-y-3">
						<h3 className="text-sm font-semibold text-text-light">{group.title}</h3>
						<ul className="space-y-3">
							{group.list.map((event) => (
								<li key={event.id}>
									<TrainingUnitCard
										event={event}
										to={`${base}/equipas/${teamId}/treinos/${event.id}`}
										today={today}
									/>
								</li>
							))}
						</ul>
					</section>
				))}
		</div>
	);
}
