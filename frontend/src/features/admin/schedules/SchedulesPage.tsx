import { useEffect, useMemo, useRef, useState } from "react";
import { type AdminActivity, fetchAdminActivities } from "@/api/activities";
import { LoadingState } from "@/components/ui";
import { Button } from "@/components/ui/Button";
import { ChipGroup } from "@/components/ui/ChipGroup";
import { Dialog } from "@/components/ui/Dialog";
import { EmptyState } from "@/components/ui/EmptyState";
import { MultiSelectFilter } from "@/components/ui/MultiSelectFilter";
import { PageHeader } from "@/components/ui/PageHeader";
import { SeasonSelector } from "@/components/ui/SeasonSelector";
import { WEEKDAYS } from "@/data/constants";
import { TOUCH_QUERY, useIsPhone, useMediaQuery } from "@/hooks/useMediaQuery";
import { useRememberedSeasonSelection } from "@/hooks/useRememberedSeasonSelection";
import { t } from "@/i18n";
import { ScheduleBlockDetails } from "./ScheduleBlockDetails";
import { assignColumns, minutesToTime, type ScheduleBlock, timeToMinutes } from "./schedule.utils";

const LOCATION_COLORS: Record<string, { bg: string; border: string; text: string }> = {
	Pavilhão: {
		bg: "bg-blue-100 dark:bg-blue-900/30",
		border: "border-blue-500",
		text: "text-blue-900 dark:text-blue-300",
	},
	"Ginásio Pequeno": {
		bg: "bg-emerald-100 dark:bg-emerald-900/30",
		border: "border-emerald-500",
		text: "text-emerald-900 dark:text-emerald-300",
	},
	"Campo da Rampa": {
		bg: "bg-amber-100 dark:bg-amber-900/30",
		border: "border-amber-500",
		text: "text-amber-900 dark:text-amber-300",
	},
	Bosque: {
		bg: "bg-status-success-bg",
		border: "border-green-600",
		text: "text-green-900 dark:text-green-300",
	},
	"Sala ADCCA": {
		bg: "bg-purple-100 dark:bg-purple-900/30",
		border: "border-purple-500",
		text: "text-purple-900 dark:text-purple-300",
	},
	"Sala Xadrez": {
		bg: "bg-rose-100 dark:bg-rose-900/30",
		border: "border-rose-500",
		text: "text-rose-900 dark:text-rose-300",
	},
	"Piscina das Termas": {
		bg: "bg-cyan-100 dark:bg-cyan-900/30",
		border: "border-cyan-500",
		text: "text-cyan-900 dark:text-cyan-300",
	},
};

const PAVILION: readonly string[] = ["Pavilhão"];

interface AdminSchedulesPageProps {
	/**
	 * The places picked when the page opens; none shows them all. Admins start on the pavilion, as
	 * every activity at once is unreadable; a coach only has their own teams, wherever they train.
	 */
	readonly initialLocations?: readonly string[];
}

export function AdminSchedulesPage({ initialLocations = PAVILION }: AdminSchedulesPageProps) {
	const [activities, setActivities] = useState<AdminActivity[]>([]);
	const [loading, setLoading] = useState(true);
	const [error, setError] = useState<string | null>(null);
	const [filterSports, setFilterSports] = useState<Set<string>>(new Set());
	const [filterLocations, setFilterLocations] = useState<Set<string>>(
		() => new Set(initialLocations),
	);
	// Phones show one day at a time, starting with today on a weekday.
	const isPhone = useIsPhone();
	const [phoneDay, setPhoneDay] = useState<string>(
		() => WEEKDAYS[new Date().getDay() - 1]?.key ?? WEEKDAYS[0].key,
	);
	const shownDays = isPhone ? WEEKDAYS.filter((d) => d.key === phoneDay) : WEEKDAYS;
	// Without hover a tap can't keep a tooltip open, so the details open in a sheet instead.
	const isTouch = useMediaQuery(TOUCH_QUERY);
	const [selectedBlock, setSelectedBlock] = useState<ScheduleBlock | null>(null);

	// Kept in the address and for this tab; starts on the active season.
	const { seasons, selectedSeason, setSelectedSeason, loaded, loadFailed } =
		useRememberedSeasonSelection("horarios");
	useEffect(() => {
		if (loadFailed) setError(t("common.loadError"));
		// Nothing to show without a season (none active and none chosen).
		if (loadFailed || (loaded && !selectedSeason)) setLoading(false);
	}, [loaded, loadFailed, selectedSeason]);

	useEffect(() => {
		if (!selectedSeason) return;
		setLoading(true);
		setError(null);
		fetchAdminActivities(selectedSeason)
			.then(setActivities)
			.catch(() => setError(t("common.loadError")))
			.finally(() => setLoading(false));
	}, [selectedSeason]);

	const filteredActivities = useMemo(
		() =>
			activities.filter((a) => {
				const matchSport = filterSports.size === 0 || filterSports.has(a.sport);
				const matchLocation = filterLocations.size === 0 || filterLocations.has(a.location);
				return matchSport && matchLocation;
			}),
		[activities, filterSports, filterLocations],
	);

	const scheduleBlocks: ScheduleBlock[] = useMemo(
		() =>
			filteredActivities.flatMap((activity) =>
				activity.schedule.map((slot) => ({
					activity,
					weekday: slot.weekday,
					startTime: slot.startTime,
					endTime: slot.endTime,
				})),
			),
		[filteredActivities],
	);

	const { startHour, endHour } = useMemo(() => {
		if (scheduleBlocks.length === 0) return { startHour: 8, endHour: 20 };
		let minMin = 24 * 60,
			maxMin = 0;
		for (const b of scheduleBlocks) {
			const s = timeToMinutes(b.startTime);
			const e = timeToMinutes(b.endTime);
			if (s < minMin) minMin = s;
			if (e > maxMin) maxMin = e;
		}
		return { startHour: Math.floor(minMin / 60), endHour: Math.ceil(maxMin / 60) };
	}, [scheduleBlocks]);

	const allSports = useMemo(
		() =>
			[...new Set(activities.map((a) => a.sport))]
				.sort((a, b) => a.localeCompare(b, "pt"))
				.map((k) => ({ key: k, label: k })),
		[activities],
	);
	const allLocations = useMemo(
		() =>
			[...new Set(activities.map((a) => a.location))]
				.sort((a, b) => a.localeCompare(b, "pt"))
				.map((k) => ({ key: k, label: k })),
		[activities],
	);

	const blocksByDay = useMemo(() => {
		const map: Record<string, ScheduleBlock[]> = {};
		for (const day of WEEKDAYS)
			map[day.key] = scheduleBlocks
				.filter((b) => b.weekday === day.key)
				.sort((a, b) => timeToMinutes(a.startTime) - timeToMinutes(b.startTime));
		return map;
	}, [scheduleBlocks]);

	const timeSlots = useMemo(() => {
		const s: string[] = [];
		for (let h = startHour; h < endHour; h++) s.push(minutesToTime(h * 60));
		return s;
	}, [startHour, endHour]);

	if (loading)
		return (
			<div>
				<PageHeader title={t("admin.schedules.title")} />
				<LoadingState className="mt-4" />
			</div>
		);

	if (error)
		return (
			<div>
				<PageHeader title={t("admin.schedules.title")} />
				<EmptyState message={error} variant="card" className="mt-6" />
			</div>
		);

	return (
		<div>
			<PageHeader
				title={t("admin.schedules.title")}
				titleAside={
					seasons.length > 0 && (
						<SeasonSelector
							seasons={seasons}
							selected={selectedSeason}
							onSelect={setSelectedSeason}
						/>
					)
				}
				subtitle={t("admin.schedules.subtitle")}
			/>

			{/* Filters */}
			<div className="mt-5 flex flex-wrap items-end gap-4">
				<MultiSelectFilter
					id="filter-sport"
					label={t("admin.schedules.filterSport")}
					options={allSports}
					selected={filterSports}
					onChange={setFilterSports}
				/>
				<MultiSelectFilter
					id="filter-location"
					label={t("admin.schedules.filterLocation")}
					options={allLocations}
					selected={filterLocations}
					onChange={setFilterLocations}
				/>
				{(filterSports.size > 0 || filterLocations.size > 0) && (
					<Button
						variant="ghost"
						size="sm"
						onClick={() => {
							setFilterSports(new Set());
							setFilterLocations(new Set());
						}}
						className="whitespace-nowrap"
					>
						{t("admin.schedules.clearFilters")}
					</Button>
				)}
			</div>

			{isPhone && (
				<ChipGroup
					legend={t("admin.schedules.dayPicker")}
					hideLegend
					name="schedule-day"
					options={WEEKDAYS.map((d) => ({ value: d.key, label: d.shortLabel }))}
					value={phoneDay}
					onChange={setPhoneDay}
					className="mt-5"
				/>
			)}

			{/* Calendar grid */}
			<div className="mt-4 overflow-x-auto rounded-xl border border-border bg-surface sm:mt-6">
				<div
					className={`grid ${isPhone ? "grid-cols-[56px_1fr]" : "min-w-225 grid-cols-[80px_repeat(5,1fr)]"}`}
				>
					<div className="border-b border-border bg-bg-light p-3" />
					{shownDays.map((day) => (
						<div
							key={day.key}
							className="border-b border-l border-border bg-bg-light p-3 text-center text-sm font-semibold text-on-surface-variant"
						>
							{day.shortLabel}
						</div>
					))}

					<div className="relative border-r border-border">
						{timeSlots.map((time) => (
							<div
								key={time}
								className="flex h-16 items-start justify-end border-b border-border px-2 pt-1 text-xs text-text-light"
							>
								{time}
							</div>
						))}
					</div>

					{shownDays.map((day) => {
						const dayBlocks = blocksByDay[day.key] ?? [];
						const columns = assignColumns(dayBlocks);
						return (
							<div
								key={day.key}
								className="relative border-l border-border"
								style={{ height: `${(endHour - startHour) * 64}px` }}
							>
								{timeSlots.map((time, i) => (
									<div
										key={time}
										className="absolute left-0 right-0 border-b border-border"
										style={{ top: `${i * 64}px`, height: "64px" }}
									/>
								))}
								{columns.map(({ block, column, totalColumns }) => {
									const startMin = timeToMinutes(block.startTime) - startHour * 60;
									const duration = timeToMinutes(block.endTime) - timeToMinutes(block.startTime);
									const topPx = (startMin / 60) * 64;
									const heightPx = (duration / 60) * 64;
									const colors = LOCATION_COLORS[block.activity.location] ?? {
										bg: "bg-surface-container",
										border: "border-outline",
										text: "text-on-surface",
									};
									const widthPct = 100 / totalColumns;
									const leftPct = column * widthPct;
									return (
										<div
											key={`${block.activity.id}-${block.weekday}-${block.startTime}`}
											className={`absolute overflow-visible rounded-md border-l-4 ${colors.border} ${colors.bg} px-2 py-1 shadow-sm`}
											style={{
												top: `${topPx}px`,
												height: `${heightPx}px`,
												left: `calc(${leftPct}% + 2px)`,
												width: `calc(${widthPct}% - 4px)`,
											}}
										>
											<p
												className={`text-[11px] font-semibold leading-tight ${colors.text} truncate`}
											>
												{block.activity.sport}
											</p>
											<p className={`text-[10px] leading-tight ${colors.text} truncate`}>
												{block.activity.level}
											</p>
											{heightPx > 40 && (
												<p className="text-[10px] leading-tight text-text-light truncate">
													{block.startTime}–{block.endTime}
												</p>
											)}
											{isTouch ? (
												<button
													type="button"
													className="absolute inset-0 cursor-pointer"
													aria-label={blockTitle(block)}
													onClick={() => setSelectedBlock(block)}
												/>
											) : (
												<ScheduleTooltip block={block} />
											)}
										</div>
									);
								})}
							</div>
						);
					})}
				</div>
			</div>

			{/* Legend */}
			<div className="mt-5 flex flex-wrap gap-3">
				{allLocations.map((loc) => {
					const colors = LOCATION_COLORS[loc.key];
					if (!colors) return null;
					const isActive = filterLocations.size === 0 || filterLocations.has(loc.key);
					const activeClass = isActive
						? `${colors.border} ${colors.bg}`
						: "border-outline bg-surface-container";
					return (
						<button
							type="button"
							key={loc.key}
							onClick={() => {
								const n = new Set(filterLocations);
								n.has(loc.key) ? n.delete(loc.key) : n.add(loc.key);
								setFilterLocations(n);
							}}
							className={`flex min-h-11 cursor-pointer items-center gap-2 border-l-4 px-3 transition ${activeClass}`}
						>
							<span className={`text-sm font-medium ${isActive ? colors.text : "text-text-muted"}`}>
								{loc.label}
							</span>
						</button>
					);
				})}
			</div>

			<p className="mt-4 text-xs text-text-light">
				{t("admin.schedules.activitiesCount", {
					count: String(filteredActivities.length),
					blocks: String(scheduleBlocks.length),
				})}
			</p>

			<Dialog
				open={selectedBlock !== null}
				onClose={() => setSelectedBlock(null)}
				title={selectedBlock ? blockTitle(selectedBlock) : ""}
			>
				{selectedBlock && <ScheduleBlockDetails block={selectedBlock} />}
			</Dialog>
		</div>
	);
}

function blockTitle(block: ScheduleBlock): string {
	return `${block.activity.sport} — ${block.activity.level}`;
}

function ScheduleTooltip({ block }: Readonly<{ block: ScheduleBlock }>) {
	const triggerRef = useRef<HTMLDivElement>(null);
	const tooltipRef = useRef<HTMLDivElement>(null);
	const [visible, setVisible] = useState(false);
	const [position, setPosition] = useState<{ top: number; left: number }>({ top: 0, left: 0 });

	function show() {
		if (!triggerRef.current) return;
		const rect = triggerRef.current.getBoundingClientRect();
		const tooltipWidth = 208; // w-52 = 13rem = 208px
		const tooltipHeight = tooltipRef.current?.offsetHeight ?? 200;
		const spaceBelow = window.innerHeight - rect.top;
		const top = spaceBelow < tooltipHeight ? rect.bottom - tooltipHeight : rect.top;
		const spaceRight = window.innerWidth - rect.right;
		const left = spaceRight < tooltipWidth + 16 ? rect.left - tooltipWidth - 8 : rect.right + 8;
		setPosition({ top, left: Math.max(8, left) });
		setVisible(true);
	}

	function hide() {
		setVisible(false);
	}

	return (
		<>
			{/* biome-ignore lint/a11y/noStaticElementInteractions: hover-only tooltip trigger, not interactive */}
			<div ref={triggerRef} className="absolute inset-0" onMouseEnter={show} onMouseLeave={hide} />
			{visible && (
				<div
					ref={tooltipRef}
					className="pointer-events-none fixed z-[9999] w-52 rounded-lg border border-border bg-surface p-3 shadow-lg"
					style={{ top: `${position.top}px`, left: `${position.left}px` }}
				>
					<p className="text-xs font-semibold text-on-surface">{blockTitle(block)}</p>
					<ScheduleBlockDetails block={block} />
				</div>
			)}
		</>
	);
}
