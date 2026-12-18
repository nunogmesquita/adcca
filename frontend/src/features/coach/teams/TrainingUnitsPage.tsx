import { useState } from "react";
import {
	createEvent,
	deleteEvent,
	deleteEvents,
	type TeamEvent,
	type TeamEventInput,
} from "@/api/coachCalendar";
import {
	Alert,
	Button,
	ConfirmDialog,
	CreateButton,
	EmptyState,
	LoadingState,
	ShowMoreList,
} from "@/components/ui";
import { usePanelBase, useReadOnly } from "@/contexts/ReadOnlyContext";
import { t } from "@/i18n";
import { todayIso } from "@/utils/dateUtils";
import { addDays, lisbonParts, startOfWeek } from "../calendar/calendarDates";
import { CurrentWeekObjectives } from "../components/CurrentWeekObjectives";
import { EventDialog } from "../components/EventDialog";
import { TrainingUnitCard } from "../components/TrainingUnitCard";
import { useTeamCalendar } from "../hooks/useTeamCalendar";
import { blockOn, weekNumber } from "../plan/seasonPlan";
import { usePlan } from "../plan/usePlan";
import { useTeamContext, useTeamFeatures } from "./TeamContext";

/** How many UT each column shows before "Ver mais". */
const PAGE = 8;

/**
 * The team's training units (UT) in two columns: the ones done on the left, newest first, and
 * today's and the next ones on the right; on a phone the next ones come first. Each column shows a
 * few at a time. Above them, this week's units (the current microciclo) sit side by side. A unit
 * still to come can be cancelled from its card, and one already done deleted, with its attendance.
 * "Selecionar" ticks several, or a whole column, to delete them at once.
 */
export function TrainingUnitsPage() {
	const { teamId } = useTeamContext();
	const base = usePanelBase();
	const { calendar, loading, error, reload } = useTeamCalendar(teamId);
	// Only a team that plans has week objectives, ticked from its training blocks.
	const plans = useTeamFeatures().planning !== "NONE";
	const { plan } = usePlan(teamId, plans);
	const readOnly = useReadOnly();
	const [cancelling, setCancelling] = useState<TeamEvent | null>(null);
	const [busy, setBusy] = useState(false);
	const [cancelError, setCancelError] = useState<string | null>(null);
	// Null outside the selection mode; the ids ticked inside it.
	const [selected, setSelected] = useState<ReadonlySet<string> | null>(null);
	const [confirmBulk, setConfirmBulk] = useState(false);
	const [adding, setAdding] = useState(false);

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
			selection={
				selected
					? {
							selected: selected.has(event.id),
							onToggle: () => {
								const next = new Set(selected);
								if (!next.delete(event.id)) next.add(event.id);
								setSelected(next);
							},
						}
					: undefined
			}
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
	const add = async (input: TeamEventInput) => {
		await createEvent(teamId, input);
		setAdding(false);
		await reload();
	};
	const removeSelected = async () => {
		if (!selected || selected.size === 0) return;
		setBusy(true);
		try {
			await deleteEvents(teamId, [...selected]);
			setSelected(null);
			setConfirmBulk(false);
			await reload();
		} catch (err) {
			setCancelError(err instanceof Error ? err.message : t("coach.calendar.errorSave"));
			setConfirmBulk(false);
		} finally {
			setBusy(false);
		}
	};
	const selectAll = (list: readonly TeamEvent[]) => {
		const next = new Set(selected);
		const all = list.every((e) => next.has(e.id));
		for (const e of list) {
			if (all) next.delete(e.id);
			else next.add(e.id);
		}
		setSelected(next);
	};
	const cancellingLabel =
		cancelling?.utNumber != null
			? t("coach.calendar.utLabel", { number: String(cancelling.utNumber) })
			: t("coach.units.training");

	return (
		<div className="space-y-6">
			<div className="flex flex-wrap items-center justify-between gap-3">
				<h2 className="text-lg font-semibold text-on-surface">{t("coach.units.title")}</h2>
				{!readOnly && (
					<div className="flex items-center gap-2">
						{selected && (
							<Button
								variant="destructive"
								size="sm"
								disabled={selected.size === 0}
								onClick={() => setConfirmBulk(true)}
							>
								{t("coach.units.deleteSelected", { count: String(selected.size) })}
							</Button>
						)}
						{units.length > 0 && (
							<Button
								variant="outline"
								size="sm"
								onClick={() => setSelected(selected ? null : new Set())}
							>
								{selected ? t("common.cancel") : t("coach.units.selectMode")}
							</Button>
						)}
						{!selected && (
							<CreateButton label={t("coach.units.add")} onClick={() => setAdding(true)} />
						)}
					</div>
				)}
			</div>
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
						</span>{" "}
						{plans && plan && (
							<CurrentWeekObjectives
								teamId={teamId}
								monday={monday}
								offered={
									(blockOn(plan.blocks, monday) ?? blockOn(plan.blocks, addDays(monday, 6)))
										?.objectives ?? []
								}
								readOnly={readOnly}
							/>
						)}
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
							<div className="flex items-center justify-between gap-2">
								<h3 className="text-sm font-semibold text-text-light">
									{group.title} <span className="font-normal">({group.list.length})</span>
								</h3>
								{selected && group.list.length > 0 && (
									<Button variant="link" size="sm" onClick={() => selectAll(group.list)}>
										{group.list.every((e) => selected.has(e.id))
											? t("coach.units.selectNone")
											: t("coach.units.selectAll")}
									</Button>
								)}
							</div>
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

			{adding && (
				<EventDialog
					event={null}
					defaults={{
						date: today,
						location: units.find((e) => e.location)?.location ?? null,
						type: "TRAINING",
						repeatUntil: calendar.settings.trainingEnd,
					}}
					eventTypes={["TRAINING"]}
					newTitle={t("coach.units.add")}
					onSave={add}
					onClose={() => setAdding(false)}
				/>
			)}

			<ConfirmDialog
				open={confirmBulk}
				title={t("coach.units.deleteSelectedTitle", { count: String(selected?.size ?? 0) })}
				message={t("coach.units.deleteSelectedMessage")}
				confirmLabel={t("coach.units.deleteSelected", { count: String(selected?.size ?? 0) })}
				cancelLabel={t("coach.calendar.eventKeep")}
				loading={busy}
				loadingText={t("common.saving")}
				onConfirm={() => void removeSelected()}
				onCancel={() => setConfirmBulk(false)}
			/>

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
