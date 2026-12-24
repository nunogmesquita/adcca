import { useState } from "react";
import { useNavigate } from "react-router";
import { deleteEvents, type TeamEvent } from "@/api/coachCalendar";
import { Alert, Button, ConfirmDialog, EmptyState } from "@/components/ui";
import { useReadOnly } from "@/contexts/ReadOnlyContext";
import { t } from "@/i18n";
import { trainingDay } from "../attendance/trainings";
import {
	addDays,
	addMonths,
	monthEnd,
	monthKey,
	monthStart,
	weekDays,
	weekKey,
} from "../calendar/calendarDates";
import { PeriodStepper } from "../components/PeriodStepper";
import { TrainingLegend } from "../components/TrainingLegend";
import { TrainingMonth } from "../components/TrainingMonth";
import { TrainingRow } from "../components/TrainingRow";
import { TrainingWeek } from "../components/TrainingWeek";
import { TrainingYear } from "../components/TrainingYear";
import { useTeamContext } from "./TeamContext";
import { useTrainingsOutlet } from "./TrainingsLayout";

const asDate = (day: string) => new Date(`${day}T00:00:00Z`);
const dayMonth = new Intl.DateTimeFormat("pt-PT", {
	day: "numeric",
	month: "long",
	timeZone: "UTC",
});
const monthYear = new Intl.DateTimeFormat("pt-PT", {
	month: "long",
	year: "numeric",
	timeZone: "UTC",
});

/** "14 a 20 de dezembro", or "28 de dezembro a 3 de janeiro" across two months. */
function weekTitle(date: string): string {
	const days = weekDays(date);
	const first = days[0] ?? date;
	const last = days[6] ?? date;
	const from =
		monthKey(first) === monthKey(last)
			? String(Number(first.slice(8)))
			: dayMonth.format(asDate(first));
	return `${from} a ${dayMonth.format(asDate(last))}`;
}

export function TrainingsWeekPage() {
	const { calendar, today, focus, setFocus, hrefOf, addTraining, openOther } = useTrainingsOutlet();
	return (
		<div className="space-y-4">
			<PeriodStepper
				title={weekTitle(focus)}
				previousLabel={t("coach.calendar.previous")}
				nextLabel={t("coach.calendar.next")}
				onPrevious={() => setFocus(addDays(focus, -7))}
				onNext={() => setFocus(addDays(focus, 7))}
				onToday={weekKey(focus) === weekKey(today) ? undefined : () => setFocus(today)}
			/>
			<TrainingWeek
				date={focus}
				today={today}
				events={calendar.events}
				blackouts={calendar.blackouts}
				onAdd={addTraining}
				renderEvent={(event) => (
					<TrainingRow event={event} today={today} href={hrefOf(event)} onOpenOther={openOther} />
				)}
			/>
		</div>
	);
}

export function TrainingsMonthPage() {
	const { teamId } = useTeamContext();
	const readOnly = useReadOnly();
	const { calendar, trainings, today, focus, setFocus, reload, hrefOf, addTraining, openOther } =
		useTrainingsOutlet();
	// Null while not choosing; the choice stays from month to month, to delete a longer break.
	const [selected, setSelected] = useState<ReadonlySet<string> | null>(null);
	const [confirming, setConfirming] = useState(false);
	const [busy, setBusy] = useState(false);
	const [error, setError] = useState<string | null>(null);

	const month = monthKey(focus);
	const events = calendar.events
		.filter((e) => trainingDay(e).startsWith(month))
		.sort((a, b) => a.startsAt.localeCompare(b.startsAt));
	const ofMonth = events.filter((e) => e.type === "TRAINING");
	const off = calendar.blackouts.filter(
		(b) => b.startDate <= monthEnd(month) && b.endDate >= monthStart(month),
	);
	const chosen = trainings.filter((x) => selected?.has(x.id));
	const recorded = chosen.filter((x) => x.attendance).length;
	const allChosen = ofMonth.length > 0 && ofMonth.every((x) => selected?.has(x.id));

	const toggle = (list: readonly TeamEvent[], on: boolean) => {
		const next = new Set(selected);
		for (const training of list) {
			if (on) next.add(training.id);
			else next.delete(training.id);
		}
		setSelected(next);
	};
	const remove = async () => {
		setBusy(true);
		setError(null);
		try {
			await deleteEvents(
				teamId,
				chosen.map((x) => x.id),
			);
			setSelected(null);
			await reload();
		} catch (err) {
			setError(err instanceof Error ? err.message : t("coach.calendar.errorSave"));
		} finally {
			setConfirming(false);
			setBusy(false);
		}
	};

	return (
		<div className="space-y-4">
			<PeriodStepper
				title={monthYear.format(asDate(monthStart(month)))}
				previousLabel={t("coach.calendar.previous")}
				nextLabel={t("coach.calendar.next")}
				onPrevious={() => setFocus(monthStart(addMonths(month, -1)))}
				onNext={() => setFocus(monthStart(addMonths(month, 1)))}
				onToday={month === monthKey(today) ? undefined : () => setFocus(today)}
			/>
			{error && <Alert>{error}</Alert>}
			<div className="grid gap-5 lg:grid-cols-2 lg:items-start">
				<div className="space-y-3">
					<TrainingMonth
						month={month}
						today={today}
						trainings={ofMonth}
						blackouts={calendar.blackouts}
						hrefOf={hrefOf}
						// While choosing what to delete, a stray tap must not open another dialog.
						onAdd={selected ? undefined : addTraining}
					/>
					<TrainingLegend />
					{off.length > 0 && (
						<p className="text-sm text-text-light">
							{t("coach.trainings.holidays")}:{" "}
							{off
								.map((b) => `${Number(maxDay(b.startDate, monthStart(month)).slice(8))} ${b.name}`)
								.join(", ")}
						</p>
					)}
				</div>
				<section aria-labelledby="month-trainings" className="space-y-2">
					<div className="flex min-h-11 flex-wrap items-center justify-between gap-2">
						<h3 id="month-trainings" className="font-bold text-on-surface">
							{t("coach.trainings.ofMonth")}
						</h3>
						{!readOnly && !selected && ofMonth.length > 0 && (
							<Button variant="outline" onClick={() => setSelected(new Set())}>
								{t("coach.trainings.select")}
							</Button>
						)}
						{selected && (
							<div className="flex flex-wrap gap-2">
								<Button variant="outline" onClick={() => setSelected(null)}>
									{t("common.cancel")}
								</Button>
								<Button
									variant="destructive"
									disabled={chosen.length === 0}
									onClick={() => setConfirming(true)}
								>
									{t("coach.trainings.deleteMany", { count: String(chosen.length) })}
								</Button>
							</div>
						)}
					</div>
					{selected && ofMonth.length > 0 && (
						<Button variant="link" onClick={() => toggle(ofMonth, !allChosen)}>
							{t(allChosen ? "coach.trainings.selectNone" : "coach.trainings.selectAll")}
						</Button>
					)}
					{events.length === 0 ? (
						<EmptyState variant="section" message={t("coach.trainings.noneInMonth")} />
					) : (
						<ul className="divide-y divide-border border border-border bg-surface">
							{events.map((event) => (
								<li key={event.id}>
									<TrainingRow
										event={event}
										today={today}
										href={hrefOf(event)}
										onOpenOther={openOther}
										showDay
										selection={
											selected
												? {
														selected: selected.has(event.id),
														onToggle: () => toggle([event], !selected.has(event.id)),
													}
												: undefined
										}
									/>
								</li>
							))}
						</ul>
					)}
				</section>
			</div>
			<ConfirmDialog
				open={confirming}
				title={
					chosen.length === 1
						? t("coach.trainings.deleteManyTitleOne")
						: t("coach.trainings.deleteManyTitle", { count: String(chosen.length) })
				}
				message={manyMessage(recorded)}
				confirmLabel={t("coach.trainings.deleteMany", { count: String(chosen.length) })}
				loading={busy}
				loadingText={t("common.saving")}
				onConfirm={() => void remove()}
				onCancel={() => setConfirming(false)}
			/>
		</div>
	);
}

const maxDay = (a: string, b: string) => (a > b ? a : b);

/** What deleting several takes with it: how many already have attendance. */
function manyMessage(recorded: number): string {
	if (recorded === 0) return t("coach.trainings.deleteManyMessage");
	if (recorded === 1) return t("coach.trainings.deleteManyRecordedOne");
	return t("coach.trainings.deleteManyRecorded", { count: String(recorded) });
}

export function TrainingsYearPage() {
	const navigate = useNavigate();
	const { calendar, trainings, today, setFocus } = useTrainingsOutlet();
	return (
		<div className="space-y-4">
			<TrainingYear
				from={calendar.settings.trainingStart}
				to={calendar.settings.trainingEnd}
				today={today}
				trainings={trainings}
				onSelectMonth={(month) => {
					setFocus(monthStart(month));
					navigate("../mes");
				}}
			/>
			<TrainingLegend />
		</div>
	);
}
