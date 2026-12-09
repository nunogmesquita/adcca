import { Alert, EmptyState, LoadingState, ShowMoreList } from "@/components/ui";
import { usePanelBase } from "@/contexts/ReadOnlyContext";
import { t } from "@/i18n";
import { todayIso } from "@/utils/dateUtils";
import { lisbonParts } from "../calendar/calendarDates";
import { TrainingUnitCard } from "../components/TrainingUnitCard";
import { useTeamCalendar } from "../hooks/useTeamCalendar";
import { useTeamContext } from "./TeamContext";

/** How many UT each column shows before "Ver mais". */
const PAGE = 8;

/**
 * The team's training units (UT) in two columns: the ones done on the left, newest first, and
 * today's and the next ones on the right; on a phone the next ones come first. Each column shows a
 * few at a time.
 */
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

			{units.length > 0 && (
				<div className="grid grid-cols-1 gap-6 lg:grid-cols-2">
					{[
						{
							title: t("coach.units.done"),
							list: done,
							none: t("coach.units.noneDone"),
							order: "order-last lg:order-first",
						},
						{
							title: t("coach.units.upcoming"),
							list: upcoming,
							none: t("coach.units.noneUpcoming"),
							order: "order-first lg:order-last",
						},
					].map((group) => (
						<section
							key={group.title}
							aria-label={group.title}
							className={`space-y-3 ${group.order}`}
						>
							<h3 className="text-sm font-semibold text-text-light">
								{group.title} <span className="font-normal">({group.list.length})</span>
							</h3>
							{group.list.length === 0 ? (
								<p className="text-sm text-text-light">{group.none}</p>
							) : (
								<ShowMoreList
									items={group.list}
									pageSize={PAGE}
									itemKey={(event) => event.id}
									renderItem={(event) => (
										<TrainingUnitCard
											event={event}
											to={`${base}/equipas/${teamId}/treinos/${event.id}`}
											today={today}
										/>
									)}
								/>
							)}
						</section>
					))}
				</div>
			)}
		</div>
	);
}
