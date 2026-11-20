import { useCallback, useEffect, useMemo, useState } from "react";
import { Link } from "react-router";
import { type AthleteListItem, fetchAthletes } from "@/api/athletes";
import { type Coach, fetchCoaches } from "@/api/coaches";
import { ICONS, Icon, LoadError, LoadingState, PageHeader } from "@/components/ui";
import { SegmentedControl } from "@/components/ui/SegmentedControl";
import { t } from "@/i18n";
import { coachTitle } from "@/utils/coachTitle";
import { ageAt, parseLocalDate } from "@/utils/dateUtils";
import { shortName } from "@/utils/shortName";

type PersonType = "A" | "T";

interface BirthdayEntry {
	id: string;
	name: string;
	birthDate: string; // YYYY-MM-DD
	type: PersonType;
	/** Atleta, Treinador or Treinadora. */
	role: string;
	detail: string; // sports for athletes, sports for coaches
	linkTo: string;
}

/** "faz 29 anos" for a birthday still to come, "fez 29 anos" once it has passed. */
function birthdayAge(birthDate: string, year: number, today: Date = new Date()): string {
	const birth = parseLocalDate(birthDate);
	const day = new Date(year, birth.getMonth(), birth.getDate());
	const startOfToday = new Date(today.getFullYear(), today.getMonth(), today.getDate());
	const key = day < startOfToday ? "admin.birthdays.turned" : "admin.birthdays.turns";
	return t(key, { age: String(year - birth.getFullYear()) });
}

const TYPE_LABELS: Record<PersonType, string> = {
	get A() {
		return t("data.personTypes.A");
	},
	get T() {
		return t("data.personTypes.T");
	},
};

const MONTH_NAMES_KEYS = [
	"JANUARY",
	"FEBRUARY",
	"MARCH",
	"APRIL",
	"MAY",
	"JUNE",
	"JULY",
	"AUGUST",
	"SEPTEMBER",
	"OCTOBER",
	"NOVEMBER",
	"DECEMBER",
] as const;

function getMonthName(index: number): string {
	const key = MONTH_NAMES_KEYS[index];
	return key ? t(`data.months.${key}` as never) : "";
}

const WEEKDAY_ABBR_KEYS = [
	"MONDAY",
	"TUESDAY",
	"WEDNESDAY",
	"THURSDAY",
	"FRIDAY",
	"SATURDAY",
	"SUNDAY",
] as const;

function getWeekdayLabel(index: number): string {
	const key = WEEKDAY_ABBR_KEYS[index];
	return key ? t(`data.weekdaysAbbr.${key}` as never) : "";
}

function isBirthdayToday(birthDate: string): boolean {
	const today = new Date();
	const birth = parseLocalDate(birthDate);
	return today.getMonth() === birth.getMonth() && today.getDate() === birth.getDate();
}

function typeBadgeClass(type: PersonType): string {
	if (type === "T") return "bg-status-success-bg text-status-success-text";
	return "bg-status-accent-bg text-status-accent-text";
}

export function BirthdaysPage() {
	const [athletes, setAthletes] = useState<AthleteListItem[]>([]);
	const [coaches, setCoaches] = useState<Coach[]>([]);
	const [loading, setLoading] = useState(true);
	const [loadFailed, setLoadFailed] = useState(false);
	const [calendarDate, setCalendarDate] = useState(new Date());
	const [typeFilter, setTypeFilter] = useState<PersonType | "ALL">("ALL");

	const load = useCallback(() => {
		setLoading(true);
		setLoadFailed(false);
		Promise.all([fetchAthletes(), fetchCoaches()])
			.then(([a, c]) => {
				setAthletes(a);
				setCoaches(c);
			})
			.catch(() => setLoadFailed(true))
			.finally(() => setLoading(false));
	}, []);

	useEffect(load, [load]);

	// Build unified birthday entries
	const allEntries: BirthdayEntry[] = useMemo(() => {
		const entries: BirthdayEntry[] = [];
		for (const a of athletes) {
			entries.push({
				id: `a-${a.id}`,
				name: shortName(a.name),
				birthDate: a.birthDate,
				type: "A",
				role: TYPE_LABELS.A,
				detail: (a.activeSports ?? []).join(", "),
				linkTo: `/admin/atletas/${a.id}`,
			});
		}
		for (const c of coaches) {
			if (!c.birthDate) continue;
			entries.push({
				id: `t-${c.id}`,
				name: shortName(c.fullName || c.name),
				birthDate: c.birthDate,
				type: "T",
				role: coachTitle(c.gender),
				detail: (c.sports ?? []).join(", "),
				linkTo: `/admin/equipa-tecnica/${c.id}`,
			});
		}
		return entries;
	}, [athletes, coaches]);

	// Filtered entries
	const entries = useMemo(() => {
		if (typeFilter === "ALL") return allEntries;
		return allEntries.filter((e) => e.type === typeFilter);
	}, [allEntries, typeFilter]);

	// Today's birthdays
	const todayBirthdays = useMemo(() => {
		return entries.filter((e) => isBirthdayToday(e.birthDate));
	}, [entries]);

	// Birthdays by month (all months)
	const byMonth = useMemo(() => {
		const grouped: Record<number, BirthdayEntry[]> = {};
		for (const e of entries) {
			const parts = e.birthDate.split("-");
			const month = Number.parseInt(parts[1] ?? "0", 10) - 1;
			grouped[month] ??= [];
			grouped[month].push(e);
		}
		for (const month of Object.keys(grouped)) {
			grouped[Number(month)]?.sort((a, b) => {
				const dayA = Number.parseInt(a.birthDate.split("-")[2] ?? "0", 10);
				const dayB = Number.parseInt(b.birthDate.split("-")[2] ?? "0", 10);
				return dayA - dayB;
			});
		}
		return grouped;
	}, [entries]);

	// Calendar helpers
	const calendarYear = calendarDate.getFullYear();
	const calendarMonth = calendarDate.getMonth();

	const calendarDays = useMemo(() => {
		const firstDay = new Date(calendarYear, calendarMonth, 1);
		const lastDay = new Date(calendarYear, calendarMonth + 1, 0);
		let startOffset = firstDay.getDay() - 1;
		if (startOffset < 0) startOffset = 6;

		const days: { key: string; day: number | null }[] = [];
		for (let i = 0; i < startOffset; i++) days.push({ key: `spacer-${i}`, day: null });
		for (let d = 1; d <= lastDay.getDate(); d++) days.push({ key: `day-${d}`, day: d });
		return days;
	}, [calendarYear, calendarMonth]);

	// Birthdays that fall in the calendar month
	const birthdaysInMonth = useMemo(() => {
		const map = new Map<number, BirthdayEntry[]>();
		for (const e of entries) {
			const parts = e.birthDate.split("-");
			const month = Number.parseInt(parts[1] ?? "0", 10) - 1;
			const day = Number.parseInt(parts[2] ?? "0", 10);
			if (month === calendarMonth) {
				const existing = map.get(day) ?? [];
				existing.push(e);
				map.set(day, existing);
			}
		}
		return map;
	}, [entries, calendarMonth]);

	function prevMonth() {
		setCalendarDate(new Date(calendarYear, calendarMonth - 1, 1));
	}

	function nextMonth() {
		setCalendarDate(new Date(calendarYear, calendarMonth + 1, 1));
	}

	function goToToday() {
		setCalendarDate(new Date());
	}

	if (loading) {
		return (
			<div>
				<PageHeader title={t("admin.birthdays.title")} />
				<LoadingState className="mt-4" />
			</div>
		);
	}

	if (loadFailed) {
		return (
			<div>
				<PageHeader title={t("admin.birthdays.title")} />
				<LoadError className="mt-4" onRetry={load} />
			</div>
		);
	}

	const today = new Date();
	const isCurrentMonth = calendarMonth === today.getMonth() && calendarYear === today.getFullYear();

	return (
		<div>
			<PageHeader title={t("admin.birthdays.title")} subtitle={t("admin.birthdays.subtitle")} />

			<SegmentedControl
				className="mt-4"
				fill={false}
				legend={t("admin.birthdays.title")}
				name="birthday-type"
				options={[
					{ value: "ALL", label: t("admin.birthdays.filterAll") },
					{ value: "A", label: t("admin.birthdays.filterAthletes") },
					{ value: "T", label: t("admin.birthdays.filterCoaches") },
				]}
				value={typeFilter}
				onChange={setTypeFilter}
			/>

			{/* Today's birthdays banner */}
			{todayBirthdays.length > 0 && (
				<div className="mt-4 rounded-lg border border-status-warning-text/20 bg-status-warning-bg p-4">
					<p className="text-sm font-semibold text-status-warning-text">
						{t("admin.birthdays.todayBanner", { count: String(todayBirthdays.length) })}
					</p>
					<div className="mt-2 flex flex-wrap gap-2">
						{todayBirthdays.map((e) => (
							<Link
								key={e.id}
								to={e.linkTo}
								className="inline-flex items-center gap-1.5 rounded-full bg-status-warning-bg px-3 py-1 text-sm font-medium text-status-warning-text hover:brightness-95 transition"
							>
								<span
									className={`inline-flex h-4 w-4 items-center justify-center rounded text-[9px] font-bold leading-none ${typeBadgeClass(e.type)}`}
								>
									{e.type}
								</span>
								{e.name} ({t("admin.birthdays.ageYears", { age: String(ageAt(e.birthDate)) })})
							</Link>
						))}
					</div>
				</div>
			)}

			<div>
				{/* Calendar */}
				<div className="lg:col-span-2">
					<div className="mt-4 rounded-xl border border-border bg-surface p-5">
						{/* Calendar header */}
						<div className="flex flex-wrap items-center justify-between gap-2">
							<button
								type="button"
								onClick={prevMonth}
								className="flex h-11 w-11 cursor-pointer items-center justify-center rounded text-text-light hover:bg-bg-light md:h-9 md:w-9 pointer-coarse:h-11 pointer-coarse:w-11"
								aria-label={t("admin.birthdays.prevMonth")}
							>
								<Icon name={ICONS.previous} />
							</button>
							<div className="flex items-center gap-3">
								<h2 className="text-lg font-semibold text-on-surface">
									{getMonthName(calendarMonth)} {calendarYear}
								</h2>
								{!isCurrentMonth && (
									<button
										type="button"
										onClick={goToToday}
										className="rounded bg-primary/10 px-2 py-0.5 text-xs font-medium text-primary hover:bg-primary/20 cursor-pointer pointer-coarse:min-h-11 pointer-coarse:px-3"
									>
										{t("admin.birthdays.todayBtn")}
									</button>
								)}
							</div>
							<button
								type="button"
								onClick={nextMonth}
								className="flex h-11 w-11 cursor-pointer items-center justify-center rounded text-text-light hover:bg-bg-light md:h-9 md:w-9 pointer-coarse:h-11 pointer-coarse:w-11"
								aria-label={t("admin.birthdays.nextMonth")}
							>
								<Icon name={ICONS.next} />
							</button>
						</div>

						{/* Weekday headers */}
						<div className="mt-4 grid grid-cols-7 gap-1">
							{WEEKDAY_ABBR_KEYS.map((key, i) => (
								<div key={key} className="py-1 text-center text-xs font-medium text-text-light">
									{getWeekdayLabel(i)}
								</div>
							))}
						</div>

						{/* Calendar days */}
						<div className="mt-1 grid grid-cols-7 gap-1">
							{calendarDays.map(({ key, day }) => {
								if (day === null) {
									return <div key={key} className="h-12" />;
								}
								const birthdays = birthdaysInMonth.get(day);
								const hasBirthday = birthdays && birthdays.length > 0;
								const isToday = isCurrentMonth && day === today.getDate();

								return (
									<div
										key={key}
										className={`relative flex h-12 flex-col items-center justify-center rounded-lg text-sm transition ${getCalendarDayClass(isToday, !!hasBirthday)}`}
										title={
											hasBirthday
												? birthdays.map((e) => `${e.name} (${e.role})`).join(", ")
												: undefined
										}
									>
										{day}
										{hasBirthday && (
											<span className="absolute bottom-1 flex items-center gap-0.5">
												{birthdays.length <= 3 ? (
													birthdays.map((b) => (
														<span
															key={b.id}
															className="inline-block h-1.5 w-1.5 rounded-full bg-status-warning-text"
														/>
													))
												) : (
													<span className="text-[9px] font-bold text-status-warning-text">
														{birthdays.length}
													</span>
												)}
											</span>
										)}
									</div>
								);
							})}
						</div>

						{/* Calendar month birthday list */}
						{birthdaysInMonth.size > 0 && (
							<div className="mt-4 border-t border-border pt-3">
								<p className="text-xs font-semibold uppercase tracking-wider text-text-light">
									{t("admin.birthdays.birthdaysIn", { month: getMonthName(calendarMonth) })}
								</p>
								<div className="mt-2 space-y-1">
									{Array.from(birthdaysInMonth.entries())
										.sort(([a], [b]) => a - b)
										.map(([day, list]) =>
											list.map((e) => (
												<Link
													key={e.id}
													to={e.linkTo}
													className="flex items-center gap-3 rounded px-2 py-1.5 text-sm hover:bg-bg-light"
												>
													<span className="w-6 text-center font-semibold text-status-warning-text">
														{day}
													</span>
													<span
														className={`inline-flex h-4 w-4 items-center justify-center rounded text-[9px] font-bold ${typeBadgeClass(e.type)}`}
													>
														{e.type}
													</span>
													{/* Name and age on one line, the sports under them, so a phone never splits "9 anos". */}
													<span className="min-w-0 flex-1">
														<span className="font-medium text-on-surface">{e.name}</span>{" "}
														<span className="whitespace-nowrap text-text-light">
															{birthdayAge(e.birthDate, calendarYear)}
														</span>
														{e.detail && (
															<span className="block truncate text-xs text-text-light">
																{e.detail}
															</span>
														)}
													</span>
												</Link>
											)),
										)}
								</div>
							</div>
						)}
					</div>
				</div>
			</div>

			{/* Full year breakdown */}
			<div className="mt-6">
				<h2 className="text-sm font-semibold uppercase tracking-wider text-text-light">
					{t("admin.birthdays.allByMonth")}
				</h2>
				<div className="mt-3 grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4">
					{Array.from({ length: 12 }).map((_, monthIdx) => {
						const list = byMonth[monthIdx] ?? [];
						return (
							<div
								key={getMonthName(monthIdx)}
								className="rounded-lg border border-border bg-surface p-4"
							>
								<div className="flex flex-wrap items-center justify-between gap-2">
									<h3 className="text-sm font-semibold text-on-surface">
										{getMonthName(monthIdx)}
									</h3>
									<span className="rounded-full bg-primary/10 px-2 py-0.5 text-xs font-bold text-primary">
										{list.length}
									</span>
								</div>
								{list.length > 0 ? (
									<ul className="mt-2 space-y-1">
										{list.map((e) => (
											<li key={e.id} className="text-xs text-on-surface-variant">
												<Link to={e.linkTo} className="flex items-center gap-2 hover:text-primary">
													<span className="font-medium text-status-warning-text">
														{e.birthDate.split("-")[2]}
													</span>
													<span
														className={`inline-flex h-3.5 w-3.5 items-center justify-center rounded text-[8px] font-bold ${typeBadgeClass(e.type)}`}
													>
														{e.type}
													</span>
													<span className="truncate">{e.name}</span>
												</Link>
											</li>
										))}
									</ul>
								) : (
									<p className="mt-2 text-xs text-text-light">{t("admin.birthdays.noBirthdays")}</p>
								)}
							</div>
						);
					})}
				</div>
			</div>
		</div>
	);
}

function getCalendarDayClass(isToday: boolean, hasBirthday: boolean): string {
	if (isToday) return "bg-primary/10 font-bold text-primary ring-1 ring-primary/30";
	if (hasBirthday) return "bg-status-warning-bg font-medium text-status-warning-text";
	return "text-on-surface-variant hover:bg-bg-light";
}
