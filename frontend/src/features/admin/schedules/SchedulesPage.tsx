import { useEffect, useMemo, useRef, useState } from "react";
import { type AdminActivity, fetchAdminActivities, fetchSeasons, type Season } from "@/api/admin";
import { Button } from "@/components/ui/Button";
import { ChipGroup } from "@/components/ui/ChipGroup";
import { EmptyState } from "@/components/ui/EmptyState";
import { MultiSelectFilter } from "@/components/ui/MultiSelectFilter";
import { PageHeader } from "@/components/ui/PageHeader";
import { schoolYearLabel, WEEKDAYS } from "@/data/constants";
import { useIsPhone } from "@/hooks/useMediaQuery";
import { t } from "@/i18n";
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

export function AdminSchedulesPage() {
	const [seasons, setSeasons] = useState<Season[]>([]);
	const [activities, setActivities] = useState<AdminActivity[]>([]);
	const [loading, setLoading] = useState(true);
	const [error, setError] = useState<string | null>(null);
	const [filterSports, setFilterSports] = useState<Set<string>>(new Set());
	const [filterLocations, setFilterLocations] = useState<Set<string>>(new Set(["Pavilhão"]));
	// Phones show one day at a time, starting with today on a weekday.
	const isPhone = useIsPhone();
	const [phoneDay, setPhoneDay] = useState<string>(
		() => WEEKDAYS[new Date().getDay() - 1]?.key ?? WEEKDAYS[0].key,
	);
	const shownDays = isPhone ? WEEKDAYS.filter((d) => d.key === phoneDay) : WEEKDAYS;

	const activeSeason = useMemo(() => seasons.find((s) => s.active), [seasons]);

	useEffect(() => {
		fetchSeasons()
			.then((data) => {
				setSeasons(data);
				if (!data.some((s) => s.active)) setLoading(false);
			})
			.catch(() => {
				setError(t("common.loadError"));
				setLoading(false);
			});
	}, []);

	useEffect(() => {
		if (!activeSeason) return;
		setLoading(true);
		setError(null);
		fetchAdminActivities(activeSeason.name)
			.then(setActivities)
			.catch(() => setError(t("common.loadError")))
			.finally(() => setLoading(false));
	}, [activeSeason]);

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
				<p className="mt-4 text-sm text-text-light">{t("common.loading")}</p>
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
				subtitle={
					activeSeason
						? t("admin.schedules.subtitleWithSeason", { season: activeSeason.name })
						: t("admin.schedules.subtitle")
				}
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
						className="min-h-11 whitespace-nowrap md:h-9 md:min-h-0"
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
											<ScheduleTooltip block={block} />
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
							className={`flex cursor-pointer items-center gap-2 rounded-md border-l-4 px-3 py-1.5 transition ${activeClass}`}
						>
							<span className={`text-xs font-medium ${isActive ? colors.text : "text-text-muted"}`}>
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
		</div>
	);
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
		setPosition({ top, left });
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
					<p className="text-xs font-semibold text-on-surface">
						{block.activity.sport} — {block.activity.level}
					</p>
					<div className="mt-2 space-y-1 text-[11px] text-text">
						<p>
							<span className="font-medium">{t("admin.schedules.tooltipSchedule")}</span>{" "}
							{block.startTime}–{block.endTime}
						</p>
						<p>
							<span className="font-medium">{t("admin.schedules.tooltipLocation")}</span>{" "}
							{block.activity.location}
						</p>
						<p>
							<span className="font-medium">{t("admin.schedules.tooltipCoach")}</span>{" "}
							{block.activity.coach ?? t("admin.activities.coachTbd")}
						</p>
						<p>
							<span className="font-medium">{t("admin.schedules.tooltipProgram")}</span>{" "}
							{block.activity.program}
						</p>
						{block.activity.birthYears.length > 0 && (
							<p>
								<span className="font-medium">{t("admin.schedules.tooltipBirth")}</span>{" "}
								{block.activity.birthYears.join(", ")}
							</p>
						)}
						{block.activity.schoolYears.length > 0 && (
							<p>
								<span className="font-medium">{t("admin.schedules.tooltipSchool")}</span>{" "}
								{block.activity.schoolYears.map((sy) => schoolYearLabel(sy)).join(", ")}
							</p>
						)}
						<p>
							<span className="font-medium">{t("admin.schedules.tooltipPrice")}</span>{" "}
							{t("common.pricePerMonth", { price: block.activity.price })}
						</p>
						{block.activity.note && (
							<p className="mt-1 italic text-status-warning-text">⚠️ {block.activity.note}</p>
						)}
					</div>
				</div>
			)}
		</>
	);
}
