import type { Blackout, TeamEvent } from "@/api/coachCalendar";
import type { SeasonPlan, TrainingBlock } from "@/api/coachPlan";
import { useIsPhone } from "@/hooks/useMediaQuery";
import { t } from "@/i18n";
import { isWeekend, monthGrid } from "../calendar/calendarDates";
import { EVENT_CLASSES, eventTypeLabel, PAUSE_CLASSES } from "../calendar/eventStyle";
import {
	blockOn,
	eventsByDay,
	isPause,
	mainKind,
	periodMonths,
	type SeasonPeriod,
	YEAR_COLUMNS,
	yearRow,
} from "../plan/seasonPlan";

const WEEKDAYS = ["S", "T", "Q", "Q", "S", "S", "D"];
const monthFormat = new Intl.DateTimeFormat("pt-PT", { month: "long", timeZone: "UTC" });

const PERIOD_CLASSES: Record<SeasonPeriod, string> = {
	PRE_COMPETITIVE: "bg-navy-fill",
	COMPETITIVE: "bg-primary",
	OFF_SEASON: "bg-status-accent-text",
};

const KEY = ["TRAINING", "GAME", "TOURNAMENT", "PHYSICAL_TEST", "RECOVERY"] as const;

interface YearGridProps {
	/** Keys of the months to show, such as "2026-09". */
	readonly months: readonly string[];
	readonly today: string;
	readonly plan: SeasonPlan;
	readonly events: readonly TeamEvent[];
	readonly blackouts: readonly Blackout[];
	readonly onSelectDay: (day: string) => void;
	readonly onSelectBlock: (block: TrainingBlock) => void;
}

/** The year on one sheet: months down, days across with weekdays lined up, blocks under the days. */
export function YearGrid({
	months,
	today,
	plan,
	events,
	blackouts,
	onSelectDay,
	onSelectBlock,
}: YearGridProps) {
	const isPhone = useIsPhone();
	const byDay = eventsByDay(events);

	const dayClass = (day: string) => {
		if (isPause(blackouts, day)) return PAUSE_CLASSES;
		const kind = mainKind(byDay.get(day) ?? []);
		if (kind) return EVENT_CLASSES[kind];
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
												aria-label={day}
												className={`flex h-10 items-center justify-center text-sm tabular-nums ${dayClass(day)} ${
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
				<Legend />
			</div>
		);
	}

	return (
		<div>
			<div className="overflow-x-auto">
				<div className="grid min-w-[1040px] grid-cols-[minmax(0,1fr)_44px] gap-1.5">
					<div className="flex min-w-0 flex-col gap-0.5">
						<div className="grid grid-cols-[76px_minmax(0,1fr)]" aria-hidden="true">
							<span />
							<div className="grid grid-cols-[repeat(37,minmax(0,1fr))] gap-px">
								{Array.from({ length: YEAR_COLUMNS }, (_, i) => (
									<span
										// biome-ignore lint/suspicious/noArrayIndexKey: fixed columns
										key={i}
										className="text-center text-xs font-semibold text-text-light"
									>
										{WEEKDAYS[i % 7]}
									</span>
								))}
							</div>
						</div>
						{months.map((month) => {
							const row = yearRow(month);
							return (
								<div key={month} className="flex flex-col gap-px">
									<div className="grid grid-cols-[76px_minmax(0,1fr)] items-stretch">
										<b className="flex items-center text-sm font-bold capitalize text-on-surface">
											{monthFormat.format(new Date(`${month}-01T00:00:00Z`))}
										</b>
										<div className="grid grid-cols-[repeat(37,minmax(0,1fr))] gap-px">
											{row.map((day, column) =>
												day ? (
													<button
														key={day}
														type="button"
														onClick={() => onSelectDay(day)}
														aria-label={day}
														className={`flex h-[26px] items-center justify-center text-xs tabular-nums ${dayClass(day)} ${
															day === today
																? "outline outline-2 -outline-offset-2 outline-navy-ink"
																: ""
														}`}
													>
														{Number(day.slice(8))}
													</button>
												) : (
													// biome-ignore lint/suspicious/noArrayIndexKey: fixed columns
													<span key={column} />
												),
											)}
										</div>
									</div>
									<div className="grid grid-cols-[76px_minmax(0,1fr)]">
										<span />
										<BlockStrip row={row} blocks={plan.blocks} onSelect={onSelectBlock} />
									</div>
								</div>
							);
						})}
					</div>
					<Periods plan={plan} months={months} />
				</div>
			</div>
			<Legend />
		</div>
	);
}

function Legend() {
	return (
		<ul className="mt-3 flex flex-wrap gap-x-3.5 gap-y-1.5 text-sm text-text-light">
			{KEY.map((kind) => (
				<li key={kind} className="flex items-center gap-1.5">
					<span className={`size-4 ${EVENT_CLASSES[kind]}`} aria-hidden="true" />
					{eventTypeLabel(kind)}
				</li>
			))}
			<li className="flex items-center gap-1.5">
				<span className={`size-4 ${PAUSE_CLASSES}`} aria-hidden="true" />
				{t("coach.yearPlan.pause")}
			</li>
		</ul>
	);
}

function BlockStrip({
	row,
	blocks,
	onSelect,
}: {
	readonly row: readonly (string | null)[];
	readonly blocks: readonly TrainingBlock[];
	readonly onSelect: (block: TrainingBlock) => void;
}) {
	const spans: { start: number; end: number; block: TrainingBlock }[] = [];
	row.forEach((day, column) => {
		const block = day ? blockOn(blocks, day) : null;
		if (!block) return;
		const last = spans.at(-1);
		if (last?.block.id === block.id) last.end = column;
		else spans.push({ start: column, end: column, block });
	});
	return (
		<div className="grid h-4 grid-cols-[repeat(37,minmax(0,1fr))] gap-px">
			{spans.map(({ start, end, block }) => (
				<button
					key={block.id}
					type="button"
					onClick={() => onSelect(block)}
					style={{ gridColumn: `${start + 1} / ${end + 2}` }}
					className="min-w-0 overflow-hidden whitespace-nowrap bg-surface-container-high px-1 text-left text-xs font-semibold leading-4 text-on-surface"
				>
					{block.name}
				</button>
			))}
		</div>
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
