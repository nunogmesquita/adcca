import { Fragment } from "react";
import { type Blackout, EVENT_TYPES, type TeamEvent } from "@/api/coachCalendar";
import type { SeasonPlan, TrainingBlock } from "@/api/coachPlan";
import { useIsPhone } from "@/hooks/useMediaQuery";
import { t } from "@/i18n";
import {
	isWeekend,
	monthEnd,
	monthGrid,
	startOfWeek,
	weekdayIndex,
} from "../calendar/calendarDates";
import {
	EVENT_CLASSES,
	eventClasses,
	eventTypeLabel,
	HOLIDAY_CLASSES,
	PAUSE_CLASSES,
	UT_DONE_CLASSES,
	UT_DRAFT_CLASSES,
} from "../calendar/eventStyle";
import {
	blackoutOn,
	blockOn,
	type DayEntry,
	dayEntries,
	eventsByDay,
	mainKind,
	periodMonths,
	periodOf,
	type SeasonPeriod,
	weekNumber,
} from "../plan/seasonPlan";

const WEEKDAYS = ["S", "T", "Q", "Q", "S", "S", "D"];
const monthFormat = new Intl.DateTimeFormat("pt-PT", { month: "long", timeZone: "UTC" });

const PERIOD_CLASSES: Record<SeasonPeriod, string> = {
	PRE_COMPETITIVE: "bg-navy-fill",
	COMPETITIVE: "bg-primary",
	OFF_SEASON: "bg-status-accent-text",
};

interface YearGridProps {
	/** Keys of the months to show, such as "2026-09". */
	readonly months: readonly string[];
	readonly today: string;
	readonly plan: SeasonPlan;
	readonly events: readonly TeamEvent[];
	readonly blackouts: readonly Blackout[];
	readonly onSelectDay: (day: string) => void;
	/** Nothing can be added, so a day with no event does nothing. */
	readonly readOnly?: boolean;
	readonly onSelectBlock: (block: TrainingBlock) => void;
	/** The first training day, which week 1 holds; the first month's 1st when left out. */
	readonly seasonStart?: string;
}

/**
 * The season on one sheet: a row per month with its days across, each saying what is on it (the
 * UT, the game and its opponent, the holiday...), the weeks above and the training blocks below.
 */
export function YearGrid({
	months,
	today,
	plan,
	events,
	blackouts,
	onSelectDay,
	onSelectBlock,
	seasonStart,
	readOnly = false,
}: YearGridProps) {
	const isPhone = useIsPhone();
	const byDay = eventsByDay(events);

	const dayClass = (day: string) => {
		const off = blackoutOn(blackouts, day);
		const onDay = byDay.get(day) ?? [];
		const kind = mainKind(onDay);
		// A training day is green once its plan is saved and white until then.
		const tone =
			kind === "TRAINING"
				? eventClasses(onDay.find((e) => e.type === "TRAINING") ?? { type: "TRAINING" })
				: kind && EVENT_CLASSES[kind];
		// A holiday that still has something on shows it, with a dark band on top for the holiday.
		if (off?.kind === "HOLIDAY" && tone) return `${tone} border-t-4 border-plan-holiday-bg`;
		if (off) return off.kind === "HOLIDAY" ? HOLIDAY_CLASSES : PAUSE_CLASSES;
		if (tone) return tone;
		return isWeekend(day)
			? "bg-surface-dim text-text-light"
			: "bg-surface-container text-text-light";
	};

	if (isPhone) {
		// A phone shows each month as a small calendar, with the blocks it holds under it.
		return (
			<div className="space-y-4">
				<Periods plan={plan} months={months} inline />
				{months.map((month) => {
					const inMonth = (day: string) => day.startsWith(month);
					const monthBlocks = plan.blocks.filter(
						(b) => b.startsOn.slice(0, 7) <= month && b.endsOn.slice(0, 7) >= month,
					);
					return (
						<section key={month} className="rounded-lg border border-border bg-surface p-3">
							<h3 className="mb-2 text-sm font-bold capitalize text-on-surface">
								{monthFormat.format(new Date(`${month}-01T00:00:00Z`))}
							</h3>
							<div className="grid grid-cols-7 gap-0.5" aria-hidden="true">
								{WEEKDAYS.map((d, i) => (
									<span
										// biome-ignore lint/suspicious/noArrayIndexKey: fixed columns
										key={i}
										className="text-center text-xs font-semibold text-text-light"
									>
										{d}
									</span>
								))}
							</div>
							<div className="mt-0.5 grid grid-cols-7 gap-0.5">
								{monthGrid(month)
									.flat()
									.map((day) =>
										inMonth(day) ? (
											<button
												key={day}
												type="button"
												onClick={() => onSelectDay(day)}
												disabled={readOnly && !byDay.has(day)}
												aria-label={day}
												className={`flex cursor-pointer disabled:cursor-default h-10 items-center justify-center text-sm tabular-nums ${dayClass(day)} ${
													day === today
														? "outline outline-2 -outline-offset-2 outline-navy-ink"
														: ""
												}`}
											>
												{Number(day.slice(8))}
											</button>
										) : (
											<span key={day} />
										),
									)}
							</div>
							{monthBlocks.length > 0 && (
								<div className="mt-2 flex flex-wrap gap-1.5">
									{monthBlocks.map((block) => (
										<button
											key={block.id}
											type="button"
											onClick={() => onSelectBlock(block)}
											className="min-h-11 cursor-pointer rounded bg-surface-container-high px-3 text-left text-sm font-semibold text-on-surface"
										>
											{block.name}
										</button>
									))}
								</div>
							)}
						</section>
					);
				})}
				<Legend plan={plan} months={months} />
			</div>
		);
	}

	return (
		<div>
			<div className="overflow-x-auto">
				<div className="flex min-w-[1700px] flex-col gap-2">
					{months.map((month) => (
						<MonthSheet
							key={month}
							month={month}
							today={today}
							plan={plan}
							byDay={byDay}
							blackouts={blackouts}
							seasonStart={seasonStart ?? `${months[0]}-01`}
							onSelectDay={onSelectDay}
							readOnly={readOnly}
							onSelectBlock={onSelectBlock}
						/>
					))}
				</div>
			</div>
			<Legend plan={plan} months={months} />
		</div>
	);
}

/** Where an entry's colour comes from. */
function entryClasses(entry: DayEntry): string {
	if (entry.kind === "HOLIDAY") return HOLIDAY_CLASSES;
	if (entry.kind === "PAUSE") return PAUSE_CLASSES;
	return EVENT_CLASSES[entry.kind];
}

/** One month as a sheet row: days 1 to 31 across, each with a short note of everything on it. */
function MonthSheet({
	month,
	today,
	plan,
	byDay,
	blackouts,
	seasonStart,
	onSelectDay,
	readOnly,
	onSelectBlock,
}: {
	readonly month: string;
	readonly today: string;
	readonly plan: SeasonPlan;
	readonly byDay: Map<string, TeamEvent[]>;
	readonly blackouts: readonly Blackout[];
	readonly seasonStart: string;
	readonly onSelectDay: (day: string) => void;
	readonly readOnly: boolean;
	readonly onSelectBlock: (block: TrainingBlock) => void;
}) {
	const days = monthDays(month);
	const period = periodOf(plan, `${month}-15`);
	const name = monthFormat.format(new Date(`${month}-01T00:00:00Z`));
	return (
		<section
			aria-label={name}
			className="grid grid-cols-[36px_minmax(0,1fr)] gap-1.5 border border-border bg-surface py-2 pr-2"
		>
			<div
				className={`flex items-center justify-center ${period ? `${PERIOD_CLASSES[period]} text-white` : "bg-surface-container-high text-on-surface"}`}
			>
				<b className="rotate-180 font-display text-lg uppercase tracking-widest [writing-mode:vertical-rl]">
					{name}
				</b>
			</div>
			<div className="grid grid-cols-[repeat(31,minmax(0,1fr))] gap-0.5">
				{monthWeeks(days).map(({ from, to, monday }) => {
					const number = weekNumber(seasonStart, monday);
					if (number < 1) return null;
					return (
						<span
							key={monday}
							style={{ gridColumn: `${from} / ${to + 1}`, gridRow: 1 }}
							className="overflow-hidden whitespace-nowrap bg-navy-fill px-1.5 py-0.5 text-xs font-bold uppercase tracking-wide text-white"
						>
							{to - from >= 2
								? t("coach.yearPlan.weekLabel", { number: String(number) })
								: t("coach.yearPlan.weekShort", { number: String(number) })}
						</span>
					);
				})}
				{days.map((day, index) => {
					const weekend = isWeekend(day);
					const entries = dayEntries(day, byDay.get(day) ?? [], blackouts);
					const pause = entries.some((e) => e.kind === "PAUSE");
					return (
						<Fragment key={day}>
							<span
								style={{ gridColumn: index + 1, gridRow: 2 }}
								aria-hidden="true"
								className={`flex items-baseline justify-center gap-1 py-0.5 tabular-nums ${weekend ? "bg-surface-container-high text-primary" : "bg-plan-training-bg text-plan-training-text"}`}
							>
								<b className="text-sm">{Number(day.slice(8))}</b>
								<b className="text-sm">{WEEKDAYS[weekdayIndex(day)]}</b>
							</span>
							<button
								type="button"
								style={{ gridColumn: index + 1, gridRow: 3 }}
								onClick={() => onSelectDay(day)}
								disabled={readOnly && !byDay.has(day)}
								aria-label={[day, ...entries.map((e) => e.label)].join(": ")}
								title={entries.map((e) => e.label).join(" · ") || undefined}
								className={`flex h-28 cursor-pointer disabled:cursor-default flex-col gap-0.5 text-left ${
									entries.length === 0 && weekend ? "bg-surface-dim" : "bg-surface"
								} ${pause ? "[background-image:repeating-linear-gradient(135deg,var(--color-surface-container-high)_0_4px,transparent_4px_8px)]" : ""} ${
									day === today
										? "outline outline-[3px] -outline-offset-[3px] outline-navy-ink"
										: ""
								}`}
							>
								{entries.map((entry, i) => (
									<span
										// biome-ignore lint/suspicious/noArrayIndexKey: entries of one day keep their order
										key={i}
										className={`flex min-h-0 w-full flex-col items-center justify-center overflow-hidden px-0.5 text-center text-[10.5px] font-bold leading-tight ${
											// Beside what still happens, a holiday is only a thin band with its name.
											entry.kind === "HOLIDAY" && entries.length > 1 ? "flex-none py-0.5" : "flex-1"
										} ${entry.kind === "PAUSE" ? "text-status-neutral-text" : entryClasses(entry)}`}
									>
										{entry.lines.map((line, j) => (
											// biome-ignore lint/suspicious/noArrayIndexKey: lines of one entry keep their order
											<span key={j} className="max-w-full break-words">
												{line}
											</span>
										))}
									</span>
								))}
							</button>
						</Fragment>
					);
				})}
				<BlockStrip days={days} blocks={plan.blocks} onSelect={onSelectBlock} />
			</div>
		</section>
	);
}

/** The month's days, "2026-09-01" to its last. */
function monthDays(month: string): string[] {
	const last = Number(monthEnd(month).slice(8));
	return Array.from({ length: last }, (_, i) => `${month}-${String(i + 1).padStart(2, "0")}`);
}

/** The month's weeks, Monday to Sunday, cut at its edges, as day-number spans. */
function monthWeeks(days: readonly string[]) {
	const weeks: { from: number; to: number; monday: string }[] = [];
	days.forEach((day, index) => {
		const last = weeks.at(-1);
		if (last && weekdayIndex(day) !== 0) last.to = index + 1;
		else weeks.push({ from: index + 1, to: index + 1, monday: startOfWeek(day) });
	});
	return weeks;
}

/** Every kind of event a coach can create, and the rest of what the sheet shows. */
function Legend({
	plan,
	months,
}: {
	readonly plan: SeasonPlan;
	readonly months: readonly string[];
}) {
	const swatch = "size-4 shrink-0";
	return (
		<ul
			aria-label={t("coach.yearPlan.legend")}
			className="mt-3 flex flex-wrap gap-x-4 gap-y-2 text-sm text-on-surface"
		>
			{EVENT_TYPES.flatMap((kind) =>
				kind === "TRAINING"
					? [
							<li key="ut-done" className="flex items-center gap-1.5">
								<span className={`${swatch} ${UT_DONE_CLASSES}`} aria-hidden="true" />
								{t("coach.yearPlan.utDone")}
							</li>,
							<li key="ut-draft" className="flex items-center gap-1.5">
								<span className={`${swatch} ${UT_DRAFT_CLASSES}`} aria-hidden="true" />
								{t("coach.yearPlan.utDraft")}
							</li>,
						]
					: [
							<li key={kind} className="flex items-center gap-1.5">
								<span className={`${swatch} ${EVENT_CLASSES[kind]}`} aria-hidden="true" />
								{eventTypeLabel(kind)}
							</li>,
						],
			)}
			<li className="flex items-center gap-1.5">
				<span className={`${swatch} ${HOLIDAY_CLASSES}`} aria-hidden="true" />
				{t("coach.yearPlan.holiday")}
			</li>
			<li className="flex items-center gap-1.5">
				<span
					className={`${swatch} border border-border [background-image:repeating-linear-gradient(135deg,var(--color-surface-container-high)_0_3px,transparent_3px_6px)]`}
					aria-hidden="true"
				/>
				{t("coach.yearPlan.pause")}
			</li>
			<li className="flex items-center gap-1.5">
				<span
					className={`${swatch} border border-border outline outline-2 -outline-offset-2 outline-navy-ink`}
					aria-hidden="true"
				/>
				{t("coach.yearPlan.today")}
			</li>
			{periodMonths(plan, months).map(({ period }) => (
				<li key={period} className="flex items-center gap-1.5">
					<span className={`${swatch} ${PERIOD_CLASSES[period]}`} aria-hidden="true" />
					{t(`coach.yearPlan.period.${period}`)}
				</li>
			))}
		</ul>
	);
}

function BlockStrip({
	days,
	blocks,
	onSelect,
}: {
	readonly days: readonly string[];
	readonly blocks: readonly TrainingBlock[];
	readonly onSelect: (block: TrainingBlock) => void;
}) {
	const spans: { start: number; end: number; block: TrainingBlock }[] = [];
	days.forEach((day, column) => {
		const block = blockOn(blocks, day);
		if (!block) return;
		const last = spans.at(-1);
		if (last?.block.id === block.id && last.end === column - 1) last.end = column;
		else spans.push({ start: column, end: column, block });
	});
	return (
		<>
			{spans.map(({ start, end, block }) => (
				<button
					key={`${block.id}-${start}`}
					type="button"
					onClick={() => onSelect(block)}
					style={{ gridColumn: `${start + 1} / ${end + 2}`, gridRow: 4 }}
					className="min-h-6 min-w-0 cursor-pointer overflow-hidden text-ellipsis whitespace-nowrap border-t-[3px] border-navy-fill bg-surface-container-high px-1.5 text-left text-xs font-bold text-on-surface"
				>
					{block.name}
				</button>
			))}
		</>
	);
}

function Periods({
	plan,
	months,
	inline = false,
}: {
	readonly plan: SeasonPlan;
	readonly months: readonly string[];
	/** A row of chips above the months, for a phone, instead of the vertical bar beside them. */
	readonly inline?: boolean;
}) {
	if (inline) {
		return (
			<ul className="flex flex-wrap gap-1.5" aria-label={t("coach.yearPlan.periods")}>
				{periodMonths(plan, months).map(({ period }) => (
					<li
						key={period}
						className={`rounded px-2.5 py-1 text-xs font-bold text-white ${PERIOD_CLASSES[period]}`}
					>
						{t(`coach.yearPlan.period.${period}`)}
					</li>
				))}
			</ul>
		);
	}
	return (
		<ul className="flex flex-col gap-1" aria-label={t("coach.yearPlan.periods")}>
			{periodMonths(plan, months).map(({ period, months: count }) => (
				<li
					key={period}
					style={{ flexGrow: count, flexBasis: 0 }}
					className={`flex items-center justify-center overflow-hidden whitespace-nowrap text-sm font-bold text-white [writing-mode:vertical-rl] rotate-180 ${PERIOD_CLASSES[period]}`}
				>
					{t(`coach.yearPlan.period.${period}`)}
				</li>
			))}
		</ul>
	);
}
