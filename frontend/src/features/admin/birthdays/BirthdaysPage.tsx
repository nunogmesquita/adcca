import { useEffect, useMemo, useState } from "react";
import {
	type EnrollmentSubmissionAdmin,
	fetchAdminEnrollments,
	fetchSeasons,
	type Season,
} from "@/api/admin.ts";
import { SeasonSelector } from "@/features/admin/shared/SeasonSelector";
import { t } from "@/i18n";

interface AthleteBirthday {
	id: string;
	name: string;
	birthDate: string; // YYYY-MM-DD
	sports: string[];
}

const MONTH_NAMES = [
	"Janeiro",
	"Fevereiro",
	"Março",
	"Abril",
	"Maio",
	"Junho",
	"Julho",
	"Agosto",
	"Setembro",
	"Outubro",
	"Novembro",
	"Dezembro",
];

const WEEKDAY_LABELS = ["Seg", "Ter", "Qua", "Qui", "Sex", "Sáb", "Dom"];

function getAge(birthDate: string): number {
	const today = new Date();
	const birth = new Date(birthDate);
	let age = today.getFullYear() - birth.getFullYear();
	const monthDiff = today.getMonth() - birth.getMonth();
	if (monthDiff < 0 || (monthDiff === 0 && today.getDate() < birth.getDate())) {
		age--;
	}
	return age;
}

function getNextBirthday(birthDate: string): Date {
	const today = new Date();
	today.setHours(0, 0, 0, 0);
	const birth = new Date(birthDate);
	const next = new Date(today.getFullYear(), birth.getMonth(), birth.getDate());
	if (next < today) {
		next.setFullYear(next.getFullYear() + 1);
	}
	return next;
}

function getDaysUntilBirthday(birthDate: string): number {
	const today = new Date();
	today.setHours(0, 0, 0, 0);
	const next = getNextBirthday(birthDate);
	return Math.round((next.getTime() - today.getTime()) / (1000 * 60 * 60 * 24));
}

function formatDate(dateStr: string): string {
	const [, month, day] = dateStr.split("-");
	return `${day}/${month}`;
}

export function BirthdaysPage() {
	const [seasons, setSeasons] = useState<Season[]>([]);
	const [selectedSeason, setSelectedSeason] = useState<string>("");
	const [enrollments, setEnrollments] = useState<EnrollmentSubmissionAdmin[]>([]);
	const [loading, setLoading] = useState(true);
	const [calendarDate, setCalendarDate] = useState(new Date());

	useEffect(() => {
		fetchSeasons()
			.then((data) => {
				setSeasons(data);
				const active = data.find((s) => s.active);
				if (active) setSelectedSeason(active.name);
			})
			.catch(() => {});
	}, []);

	useEffect(() => {
		if (!selectedSeason) return;
		setLoading(true);
		fetchAdminEnrollments(selectedSeason)
			.then(setEnrollments)
			.catch(() => setEnrollments([]))
			.finally(() => setLoading(false));
	}, [selectedSeason]);

	// Extract unique athletes with their sports
	const athletes: AthleteBirthday[] = useMemo(() => {
		const map = new Map<string, AthleteBirthday>();
		for (const enrollment of enrollments) {
			const existing = map.get(enrollment.athlete.id);
			const sports = enrollment.selections.map((s) => s.sport);
			if (existing) {
				for (const sport of sports) {
					if (!existing.sports.includes(sport)) {
						existing.sports.push(sport);
					}
				}
			} else {
				map.set(enrollment.athlete.id, {
					id: enrollment.athlete.id,
					name: enrollment.athlete.name,
					birthDate: enrollment.athlete.birthDate,
					sports,
				});
			}
		}
		return Array.from(map.values());
	}, [enrollments]);

	// Upcoming birthdays (next 30 days)
	const upcoming = useMemo(() => {
		return athletes
			.map((a) => ({ ...a, daysUntil: getDaysUntilBirthday(a.birthDate) }))
			.filter((a) => a.daysUntil <= 30)
			.sort((a, b) => a.daysUntil - b.daysUntil);
	}, [athletes]);

	// Today's birthdays
	const todayBirthdays = useMemo(() => {
		return upcoming.filter((a) => a.daysUntil === 0);
	}, [upcoming]);

	// Birthdays by month (all months)
	const byMonth = useMemo(() => {
		const grouped: Record<number, AthleteBirthday[]> = {};
		for (const a of athletes) {
			const parts = a.birthDate.split("-");
			const month = Number.parseInt(parts[1] ?? "0", 10) - 1;
			grouped[month] ??= [];
			grouped[month].push(a);
		}
		// Sort each month by day
		for (const month of Object.keys(grouped)) {
			grouped[Number(month)]?.sort((a, b) => {
				const dayA = Number.parseInt(a.birthDate.split("-")[2] ?? "0", 10);
				const dayB = Number.parseInt(b.birthDate.split("-")[2] ?? "0", 10);
				return dayA - dayB;
			});
		}
		return grouped;
	}, [athletes]);

	// Calendar helpers
	const calendarYear = calendarDate.getFullYear();
	const calendarMonth = calendarDate.getMonth();

	const calendarDays = useMemo(() => {
		const firstDay = new Date(calendarYear, calendarMonth, 1);
		const lastDay = new Date(calendarYear, calendarMonth + 1, 0);
		// Monday = 0 based offset
		let startOffset = firstDay.getDay() - 1;
		if (startOffset < 0) startOffset = 6;

		const days: { key: string; day: number | null }[] = [];
		for (let i = 0; i < startOffset; i++) days.push({ key: `spacer-${i}`, day: null });
		for (let d = 1; d <= lastDay.getDate(); d++) days.push({ key: `day-${d}`, day: d });
		return days;
	}, [calendarYear, calendarMonth]);

	// Birthdays that fall in the calendar month (by month/day, regardless of year)
	const birthdaysInMonth = useMemo(() => {
		const map = new Map<number, AthleteBirthday[]>();
		for (const a of athletes) {
			const parts = a.birthDate.split("-");
			const month = Number.parseInt(parts[1] ?? "0", 10) - 1;
			const day = Number.parseInt(parts[2] ?? "0", 10);
			if (month === calendarMonth) {
				const existing = map.get(day) ?? [];
				existing.push(a);
				map.set(day, existing);
			}
		}
		return map;
	}, [athletes, calendarMonth]);

	function prevMonth() {
		setCalendarDate(new Date(calendarYear, calendarMonth - 1, 1));
	}

	function nextMonth() {
		setCalendarDate(new Date(calendarYear, calendarMonth + 1, 1));
	}

	function goToToday() {
		setCalendarDate(new Date());
	}

	if (loading && !enrollments.length) {
		return (
			<div>
				<h1 className="font-heading text-2xl font-semibold text-gray-800">
					{t("admin.birthdays.title")}
				</h1>
				<p className="mt-4 text-sm text-text-light">{t("common.loading")}</p>
			</div>
		);
	}

	const today = new Date();
	const isCurrentMonth = calendarMonth === today.getMonth() && calendarYear === today.getFullYear();

	return (
		<div>
			<div>
				<div className="flex items-baseline gap-3">
					<h1 className="font-heading text-2xl font-semibold text-gray-800">
						{t("admin.birthdays.title")}
					</h1>
					<SeasonSelector
						seasons={seasons}
						selected={selectedSeason}
						onSelect={setSelectedSeason}
					/>
				</div>
				<p className="mt-1 text-sm text-text-light">{t("admin.birthdays.subtitle")}</p>
			</div>

			{/* Today's birthdays banner */}
			{todayBirthdays.length > 0 && (
				<div className="mt-4 rounded-lg border border-amber-200 bg-amber-50 p-4">
					<p className="text-sm font-semibold text-amber-800">
						🎂 {t("admin.birthdays.todayBanner", { count: String(todayBirthdays.length) })}
					</p>
					<div className="mt-2 flex flex-wrap gap-2">
						{todayBirthdays.map((a) => (
							<span
								key={a.id}
								className="rounded-full bg-amber-100 px-3 py-1 text-sm font-medium text-amber-900"
							>
								{a.name} ({t("admin.birthdays.ageYears", { age: String(getAge(a.birthDate)) })})
							</span>
						))}
					</div>
				</div>
			)}

			<div className="mt-6 grid grid-cols-1 gap-6 lg:grid-cols-3">
				{/* Calendar */}
				<div className="lg:col-span-2">
					<div className="rounded-xl border border-border bg-white p-5">
						{/* Calendar header */}
						<div className="flex items-center justify-between">
							<button
								type="button"
								onClick={prevMonth}
								className="rounded p-1.5 text-text-light hover:bg-bg-light"
								aria-label={t("admin.birthdays.prevMonth")}
							>
								<svg
									className="h-5 w-5"
									fill="none"
									viewBox="0 0 24 24"
									stroke="currentColor"
									aria-hidden="true"
								>
									<path
										strokeLinecap="round"
										strokeLinejoin="round"
										strokeWidth={2}
										d="M15 19l-7-7 7-7"
									/>
								</svg>
							</button>
							<div className="flex items-center gap-3">
								<h2 className="text-lg font-semibold text-gray-800">
									{MONTH_NAMES[calendarMonth]} {calendarYear}
								</h2>
								{!isCurrentMonth && (
									<button
										type="button"
										onClick={goToToday}
										className="rounded bg-primary/10 px-2 py-0.5 text-xs font-medium text-primary hover:bg-primary/20"
									>
										{t("admin.birthdays.todayBtn")}
									</button>
								)}
							</div>
							<button
								type="button"
								onClick={nextMonth}
								className="rounded p-1.5 text-text-light hover:bg-bg-light"
								aria-label={t("admin.birthdays.nextMonth")}
							>
								<svg
									className="h-5 w-5"
									fill="none"
									viewBox="0 0 24 24"
									stroke="currentColor"
									aria-hidden="true"
								>
									<path
										strokeLinecap="round"
										strokeLinejoin="round"
										strokeWidth={2}
										d="M9 5l7 7-7 7"
									/>
								</svg>
							</button>
						</div>

						{/* Weekday headers */}
						<div className="mt-4 grid grid-cols-7 gap-1">
							{WEEKDAY_LABELS.map((label) => (
								<div key={label} className="py-1 text-center text-xs font-medium text-text-light">
									{label}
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
												? birthdays.map((a) => `${a.name} (${getAge(a.birthDate)} anos)`).join(", ")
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
															className="inline-block h-1.5 w-1.5 rounded-full bg-amber-500"
														/>
													))
												) : (
													<span className="text-[9px] font-bold text-amber-600">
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
									{t("admin.birthdays.birthdaysIn", { month: MONTH_NAMES[calendarMonth] ?? "" })}
								</p>
								<div className="mt-2 space-y-1">
									{Array.from(birthdaysInMonth.entries())
										.sort(([a], [b]) => a - b)
										.map(([day, list]) =>
											list.map((a) => (
												<div
													key={a.id}
													className="flex items-center gap-3 rounded px-2 py-1.5 text-sm hover:bg-bg-light"
												>
													<span className="w-6 text-center font-semibold text-amber-700">
														{day}
													</span>
													<span className="font-medium text-gray-800">{a.name}</span>
													<span className="text-text-light">{getAge(a.birthDate)} anos</span>
													<span className="ml-auto text-xs text-text-light">
														{a.sports.map((s) => s).join(", ")}
													</span>
												</div>
											)),
										)}
								</div>
							</div>
						)}
					</div>
				</div>

				{/* Upcoming sidebar */}
				<div>
					<div className="rounded-xl border border-border bg-white p-5">
						<h2 className="text-sm font-semibold uppercase tracking-wider text-text-light">
							{t("admin.birthdays.next30Days")}
						</h2>
						{upcoming.length === 0 ? (
							<p className="mt-3 text-sm text-text-light">{t("admin.birthdays.noUpcoming")}</p>
						) : (
							<div className="mt-3 space-y-2">
								{upcoming.map((a) => (
									<div
										key={a.id}
										className={`rounded-lg border px-3 py-2 ${
											a.daysUntil === 0 ? "border-amber-200 bg-amber-50" : "border-border"
										}`}
									>
										<div className="flex items-center justify-between">
											<span className="text-sm font-medium text-gray-800">{a.name}</span>
											<span
												className={`rounded-full px-2 py-0.5 text-xs font-semibold ${getBadgeClass(a.daysUntil)}`}
											>
												{getBadgeLabel(a.daysUntil)}
											</span>
										</div>
										<div className="mt-1 flex items-center gap-2 text-xs text-text-light">
											<span>{formatDate(a.birthDate)}</span>
											<span>·</span>
											<span>{getAge(a.birthDate)} anos</span>
											<span>·</span>
											<span>{a.sports.map((s) => s).join(", ")}</span>
										</div>
									</div>
								))}
							</div>
						)}
					</div>

					{/* Stats */}
					<div className="mt-4 rounded-xl border border-border bg-white p-5">
						<h2 className="text-sm font-semibold uppercase tracking-wider text-text-light">
							{t("admin.birthdays.summary")}
						</h2>
						<div className="mt-3 space-y-2 text-sm">
							<div className="flex justify-between">
								<span className="text-text-light">{t("admin.birthdays.totalAthletes")}</span>
								<span className="font-semibold text-gray-800">{athletes.length}</span>
							</div>
							<div className="flex justify-between">
								<span className="text-text-light">{t("admin.birthdays.thisMonth")}</span>
								<span className="font-semibold text-gray-800">
									{
										athletes.filter((a) => {
											const month = Number.parseInt(a.birthDate.split("-")[1] ?? "0", 10) - 1;
											return month === today.getMonth();
										}).length
									}
								</span>
							</div>
							<div className="flex justify-between">
								<span className="text-text-light">{t("admin.birthdays.next7Days")}</span>
								<span className="font-semibold text-gray-800">
									{upcoming.filter((a) => a.daysUntil <= 7).length}
								</span>
							</div>
						</div>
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
								key={MONTH_NAMES[monthIdx]}
								className="rounded-lg border border-border bg-white p-4"
							>
								<div className="flex items-center justify-between">
									<h3 className="text-sm font-semibold text-gray-800">{MONTH_NAMES[monthIdx]}</h3>
									<span className="rounded-full bg-primary/10 px-2 py-0.5 text-xs font-bold text-primary">
										{list.length}
									</span>
								</div>
								{list.length > 0 ? (
									<ul className="mt-2 space-y-1">
										{list.map((a) => (
											<li key={a.id} className="flex items-center gap-2 text-xs text-gray-700">
												<span className="font-medium text-amber-700">
													{a.birthDate.split("-")[2]}
												</span>
												<span className="truncate">{a.name}</span>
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
	if (hasBirthday) return "bg-amber-50 font-medium text-amber-800";
	return "text-gray-700 hover:bg-bg-light";
}

function getBadgeClass(daysUntil: number): string {
	if (daysUntil === 0) return "bg-amber-200 text-amber-900";
	if (daysUntil <= 7) return "bg-primary/10 text-primary";
	return "bg-bg-light text-text-light";
}

function getBadgeLabel(daysUntil: number): string {
	if (daysUntil === 0) return t("admin.birthdays.today");
	if (daysUntil === 1) return t("admin.birthdays.tomorrow");
	return t("admin.birthdays.daysAway", { days: String(daysUntil) });
}
