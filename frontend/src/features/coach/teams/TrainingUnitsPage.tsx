import { useState } from "react";
import { deleteEvent, type TeamEvent } from "@/api/coachCalendar";
import { Alert, ConfirmDialog, EmptyState, LoadingState, ShowMoreList } from "@/components/ui";
import { usePanelBase, useReadOnly } from "@/contexts/ReadOnlyContext";
import { t } from "@/i18n";
import { todayIso } from "@/utils/dateUtils";
import { addDays, lisbonParts, startOfWeek } from "../calendar/calendarDates";
import { TrainingUnitCard } from "../components/TrainingUnitCard";
import { useTeamCalendar } from "../hooks/useTeamCalendar";
import { weekNumber } from "../plan/seasonPlan";
import { useTeamContext } from "./TeamContext";

/** How many UT each column shows before "Ver mais". */
const PAGE = 8;

/**
 * The team's training units (UT) in two columns: the ones done on the left, newest first, and
 * today's and the next ones on the right; on a phone the next ones come first. Each column shows a
 * few at a time. Above them, this week's units (the current microciclo) sit side by side. A unit
 * still to come can be cancelled from its card, and one already done deleted, with its attendance.
 */
export function TrainingUnitsPage() {
	const { teamId } = useTeamContext();
	const base = usePanelBase();
	const { calendar, loading, error, reload } = useTeamCalendar(teamId);
	const readOnly = useReadOnly();
	const [cancelling, setCancelling] = useState<TeamEvent | null>(null);
	const [busy, setBusy] = useState(false);
	const [cancelError, setCancelError] = useState<string | null>(null);

	if (loading) return <LoadingState />;
	if (error || !calendar) return <Alert>{error ?? t("coach.calendar.errorLoad")}</Alert>;

	const today = todayIso();
	const units = calendar.events.filter((e) => e.type === "TRAINING");
	const upcoming = units.filter((e) => lisbonParts(e.startsAt).date >= today);
	const done = units.filter((e) => lisbonParts(e.startsAt).date < today).reverse();
	const monday = startOfWeek(today);
	const thisWeek = units.filter((e) => {
		const day = lisbonParts(e.startsAt).date;
		return day >= monday && day <= addDays(monday, 6);
	});
	const card = (event: (typeof units)[number]) => (
		<TrainingUnitCard
			event={event}
			to={`${base}/equipas/${teamId}/treinos/${event.id}`}
			today={today}
			onCancel={
				readOnly
					? undefined
					: () => {
							setCancelError(null);
							setCancelling(event);
						}
			}
		/>
	);
	const cancel = async () => {
		if (!cancelling) return;
		setBusy(true);
		try {
			await deleteEvent(teamId, cancelling.id);
			setCancelling(null);
			await reload();
		} catch (err) {
			setCancelError(err instanceof Error ? err.message : t("coach.calendar.errorSave"));
			setCancelling(null);
		} finally {
			setBusy(false);
		}
	};
	// A past training is deleted, with what was recorded for it; a coming one is only called off.
	const past = cancelling != null && lisbonParts(cancelling.startsAt).date < todayIso();
	const cancellingLabel =
		cancelling?.utNumber != null
			? t("coach.calendar.utLabel", { number: String(cancelling.utNumber) })
			: t("coach.units.training");

	return (
		<div className="space-y-6">
			<h2 className="text-lg font-semibold text-on-surface">{t("coach.units.title")}</h2>
			{cancelError && <Alert>{cancelError}</Alert>}

			{units.length === 0 && <EmptyState variant="card" message={t("coach.units.empty")} />}

			{units.length > 0 && (
				<section aria-label={t("coach.units.thisWeek")} className="space-y-3">
					<h3 className="text-sm font-semibold text-text-light">
						{t("coach.units.thisWeek")}{" "}
						<span className="font-normal">
							·{" "}
							{t("coach.units.weekNumber", {
								week: String(weekNumber(calendar.settings.trainingStart, monday)),
							})}
						</span>
					</h3>
					{thisWeek.length === 0 ? (
						<p className="text-sm text-text-light">{t("coach.units.noneThisWeek")}</p>
					) : (
						<ul className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-[repeat(auto-fit,minmax(16rem,1fr))]">
							{thisWeek.map((event) => (
								<li key={event.id}>{card(event)}</li>
							))}
						</ul>
					)}
				</section>
			)}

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
									renderItem={card}
								/>
							)}
						</section>
					))}
				</div>
			)}

			<ConfirmDialog
				open={cancelling !== null}
				title={t(past ? "coach.units.deleteTitle" : "coach.units.cancelTitle", {
					unit: cancellingLabel,
				})}
				message={t(past ? "coach.units.deleteMessage" : "coach.calendar.eventDeleteMessage")}
				confirmLabel={t(past ? "coach.units.deleteConfirm" : "coach.units.cancelConfirm")}
				cancelLabel={t("coach.calendar.eventKeep")}
				loading={busy}
				loadingText={t("common.saving")}
				onConfirm={() => void cancel()}
				onCancel={() => setCancelling(null)}
			/>
		</div>
	);
}
