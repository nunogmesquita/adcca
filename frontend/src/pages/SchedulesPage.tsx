import type React from "react";
import { useMemo, useState } from "react";
import { Button, PageHero } from "@/components/ui";
import { useActiveSeason } from "@/hooks/useActiveSeason";
import { useSchedulesContent } from "@/hooks/useSchedulesContent";
import { t } from "@/i18n";
import type { ActivityResponse } from "../api/client";
import { schoolYearLabel, weekdayLabel } from "../data/constants";
import { usePublicActivities } from "../hooks/usePublicActivities";
import { computeFeeRows } from "./schedulesFeeRows";

const SCHOOL_YEAR_ORDER = [
	"VERDES",
	"LARANJAS",
	"AMARELOS",
	"AZUIS",
	"VERMELHOS",
	"ANO_1",
	"ANO_2",
	"ANO_3",
	"ANO_4",
	"ANO_5",
	"ANO_6",
	"ANO_7",
	"ANO_8",
	"ANO_9",
	"ANO_10",
	"ANO_11",
	"ANO_12",
	"ANO_FAC_1",
];

export function SchedulesPage() {
	const { season } = useActiveSeason();
	const s = season ?? "";
	const { activities, loading } = usePublicActivities();
	const { content } = useSchedulesContent();
	const [birthYear, setBirthYear] = useState("");
	const [schoolYear, setSchoolYear] = useState("");
	const [sport, setSport] = useState("");

	// Info block is always computed from the full activity set, regardless of filters.
	const feeRows = useMemo(() => computeFeeRows(activities), [activities]);

	const allBirthYears = useMemo(
		() => [...new Set(activities.flatMap((a) => a.birthYears))].sort((a, b) => b - a),
		[activities],
	);
	const allSchoolYears = useMemo(() => {
		const years = [...new Set(activities.flatMap((a) => a.schoolYears))];
		return years.sort((a, b) => SCHOOL_YEAR_ORDER.indexOf(a) - SCHOOL_YEAR_ORDER.indexOf(b));
	}, [activities]);
	const allSports = useMemo(
		() => [...new Set(activities.map((a) => a.sport))].sort((a, b) => a.localeCompare(b, "pt")),
		[activities],
	);

	const filtered = useMemo(() => {
		return activities.filter((a) => {
			const matchBirth = !birthYear || a.birthYears.includes(Number(birthYear));
			const matchSchool = !schoolYear || a.schoolYears.includes(schoolYear);
			const matchSport = !sport || a.sport === sport;
			return matchBirth && matchSchool && matchSport;
		});
	}, [activities, birthYear, schoolYear, sport]);

	const regularActivities = filtered.filter((a) => a.program === "Regular");
	const hoopiActivities = filtered.filter((a) => a.program === "Hoopi");
	const hasFilters = birthYear || schoolYear || sport;

	function resetFilters() {
		setBirthYear("");
		setSchoolYear("");
		setSport("");
	}

	if (loading) {
		return <div className="py-20 text-center text-text-muted">{t("common.loading")}</div>;
	}

	return (
		<div>
			{/* Hero */}
			<PageHero
				image="/images/voleibol/voleibol6.jpg"
				label={t("pages.schedules.heroLabel", { season: s })}
				title={
					<>
						{t("pages.schedules.heroTitle")}
						<br />
						<span className="text-white/60">{t("pages.schedules.heroTitleSuffix")}</span>
					</>
				}
				subtitle={t("pages.schedules.subtitle")}
				aside={
					<a
						href="/inscricoes"
						className="group inline-flex items-center justify-center gap-2 bg-secondary px-8 py-4 text-white transition hover:bg-secondary-dark"
					>
						<span className="text-label-caps">{t("pages.schedules.heroCta")}</span>
						<span className="material-symbols-outlined text-[18px] transition-transform group-hover:translate-x-1">
							arrow_forward
						</span>
					</a>
				}
			/>

			{/* Sticky filter bar */}
			<section className="sticky top-20 z-40 border-b border-outline bg-surface/90 px-4 py-6 backdrop-blur-md lg:px-16">
				<div className="mx-auto flex max-w-7xl flex-col items-center justify-between gap-6 md:flex-row">
					<div className="flex w-full flex-wrap gap-4 md:w-auto">
						<FilterSelect
							label={t("pages.schedules.filterBirthYear")}
							value={birthYear}
							onChange={setBirthYear}
						>
							<option value="">{t("common.all")}</option>
							{allBirthYears.map((y) => (
								<option key={y} value={y}>
									{y}
								</option>
							))}
						</FilterSelect>
						<FilterSelect
							label={t("pages.schedules.filterSchoolYear")}
							value={schoolYear}
							onChange={setSchoolYear}
						>
							<option value="">{t("common.all")}</option>
							{allSchoolYears.map((y) => (
								<option key={y} value={y}>
									{schoolYearLabel(y)}
								</option>
							))}
						</FilterSelect>
						<FilterSelect
							label={t("pages.schedules.filterSport")}
							value={sport}
							onChange={setSport}
						>
							<option value="">{t("common.allFeminine")}</option>
							{allSports.map((s) => (
								<option key={s} value={s}>
									{s}
								</option>
							))}
						</FilterSelect>
						<div className="flex items-end">
							<Button variant="outline" onClick={resetFilters}>
								{t("common.clearFilters")}
							</Button>
						</div>
					</div>
					<div className="flex items-center gap-2 text-text-muted">
						<span className="material-symbols-outlined text-[16px]">info</span>
						<span className="text-label-caps">{t("pages.schedules.filterNotice")}</span>
					</div>
				</div>
			</section>

			{/* Results count */}
			<div className="container">
				<p className="py-4 text-body-md text-text-muted">
					{hasFilters
						? t("pages.schedules.showingFiltered", { count: filtered.length })
						: t("pages.schedules.showingAll", { count: filtered.length })}
				</p>
			</div>

			{/* Schedule cards */}
			<section className="bg-surface-dim pb-20">
				<div className="container">
					{regularActivities.length > 0 && (
						<ActivityGrid activities={regularActivities} variant="regular" />
					)}

					{hoopiActivities.length > 0 && (
						<ActivityGrid activities={hoopiActivities} variant="hoopi" />
					)}

					{filtered.length === 0 && (
						<div className="flex flex-col items-center justify-center py-20 text-center">
							<span className="material-symbols-outlined mb-4 text-[48px] text-text-muted">
								search_off
							</span>
							<h3 className="text-headline-lg text-on-surface">
								{t("pages.schedules.emptyTitle")}
							</h3>
							<p className="text-body-md mt-2 max-w-md text-text-muted">
								{t("pages.schedules.noActivities")}
							</p>
						</div>
					)}

					{/* Info block */}
					<div className="mt-12 border border-outline bg-surface p-6">
						<h3 className="text-label-caps mb-4 text-on-surface">
							{t("pages.schedules.importantInfo")}
						</h3>
						<ul className="space-y-2">
							{content.siblingDiscount > 0 && (
								<InfoRow
									text={t("pages.schedules.discountSibling", {
										percent: formatPercent(content.siblingDiscount),
									})}
								/>
							)}
							{content.multiActivityDiscount > 0 && (
								<InfoRow
									text={t("pages.schedules.discountMultiActivity", {
										percent: formatPercent(content.multiActivityDiscount),
									})}
								/>
							)}
							{feeRows.map((row) => (
								<InfoRow
									key={row.sports.join(",")}
									text={t("pages.schedules.feeRow", {
										sports: row.sports.join(", "),
										total: formatPercent(row.total),
									})}
								/>
							))}
							{content.infoItems.map((item) => (
								<InfoRow key={item} text={item} />
							))}
						</ul>
					</div>
				</div>
			</section>

			{/* Season start banner */}
			<section className="bg-secondary py-12">
				<div className="container flex flex-col items-center justify-between gap-8 md:flex-row">
					<div className="flex items-center gap-6">
						<span className="material-symbols-outlined text-[48px] text-white">
							event_available
						</span>
						<div>
							<h2 className="text-headline-lg uppercase text-white">
								{t("pages.schedules.seasonStartTitle")}
							</h2>
							<p className="text-body-md text-white/80">{t("pages.schedules.seasonStartDesc")}</p>
						</div>
					</div>
					<a
						href="/inscricoes"
						className="border-2 border-white bg-transparent px-8 py-4 font-mono text-xs font-semibold uppercase tracking-widest text-white transition hover:bg-white hover:text-navy"
					>
						{t("pages.schedules.seasonStartCta")}
					</a>
				</div>
			</section>
		</div>
	);
}

/* === Filter Select === */

function FilterSelect({
	label,
	value,
	onChange,
	children,
}: Readonly<{
	label: string;
	value: string;
	onChange: (v: string) => void;
	children: React.ReactNode;
}>) {
	return (
		<label className="flex min-w-[160px] flex-1 flex-col gap-1 sm:flex-initial">
			<span className="text-label-caps text-[10px] text-on-surface-variant">{label}</span>
			<div className="relative">
				<select
					value={value}
					onChange={(e) => onChange(e.target.value)}
					className="w-full appearance-none border border-outline bg-surface px-4 py-2 pr-10 font-mono text-xs font-semibold uppercase tracking-wider text-on-surface transition focus:border-primary focus:outline-none focus:ring-1 focus:ring-primary sm:w-48"
				>
					{children}
				</select>
				<span className="material-symbols-outlined pointer-events-none absolute right-3 top-1/2 -translate-y-1/2 text-on-surface-variant">
					arrow_drop_down
				</span>
			</div>
		</label>
	);
}

/* === Activity Grid === */

function ActivityGrid({
	activities,
	variant,
}: Readonly<{
	activities: ActivityResponse[];
	variant: "regular" | "hoopi";
}>) {
	let currentSport = "";
	return (
		<div className="grid grid-cols-1 gap-6 sm:grid-cols-2 lg:grid-cols-3">
			{activities.map((activity) => {
				const showSubtitle = activity.sport !== currentSport;
				if (showSubtitle) currentSport = activity.sport;
				const prefix =
					variant === "hoopi"
						? t("pages.schedules.hoopiPrefix", { sport: activity.sport })
						: activity.sport;
				return (
					<>
						{showSubtitle && (
							<div
								key={`sub-${activity.sport}`}
								className="col-span-full mb-2 mt-8 flex items-center gap-3"
							>
								<div
									className={`h-[2px] w-8 ${variant === "hoopi" ? "bg-secondary" : "bg-primary"}`}
								/>
								<span className="text-label-caps text-on-surface">{prefix}</span>
							</div>
						)}
						<ActivityCard key={activity.id} activity={activity} variant={variant} />
					</>
				);
			})}
		</div>
	);
}

/* === Activity Card === */

function ActivityCard({
	activity,
	variant,
}: Readonly<{
	activity: ActivityResponse;
	variant: "regular" | "hoopi";
}>) {
	const accentColor = variant === "hoopi" ? "text-secondary" : "text-primary";
	const badgeBg = variant === "hoopi" ? "bg-secondary" : "bg-primary";

	return (
		<a
			href="/inscricoes"
			className="group flex flex-col border border-outline bg-surface p-6 transition-all duration-300 hover:border-primary/50 hover:shadow-[0_0_15px_rgba(179,9,9,0.08)]"
		>
			{/* Header */}
			<div className="flex items-start justify-between gap-3">
				<div className="flex min-w-0 flex-col">
					<span className={`text-label-caps ${accentColor}`}>{activity.sport}</span>
					<h3 className="text-headline-lg mt-1 text-on-surface">{activity.level}</h3>
				</div>
				<span
					className={`${badgeBg} shrink-0 whitespace-nowrap px-2 py-1 font-mono text-[10px] font-semibold uppercase text-white`}
				>
					{formatBirthYears(activity.birthYears)}
				</span>
			</div>

			{/* Schedule rows */}
			<div className="mt-6 flex flex-col gap-3">
				{activity.schedule.map((s) => (
					<div
						key={`${s.weekday}-${s.startTime}`}
						className="flex items-center gap-4 border-b border-outline/50 py-2 last:border-b-0"
					>
						<div className="w-12 font-mono text-xs font-semibold uppercase text-on-surface-variant">
							{weekdayLabel(s.weekday).slice(0, 3)}
						</div>
						<div className="font-mono text-xs font-semibold text-on-surface">
							{s.startTime} - {s.endTime}
						</div>
						<div className="ml-auto text-right text-xs text-text-muted">{activity.location}</div>
					</div>
				))}
			</div>

			{/* Coach + Note */}
			{activity.coach && (
				<div className="mt-4 flex items-center gap-2 text-xs text-text-muted">
					<span className="material-symbols-outlined text-[14px]">person</span>
					{activity.coach}
				</div>
			)}

			{activity.note && (
				<div className="mt-3 flex items-center gap-1.5 border border-secondary/30 bg-secondary/5 p-2 text-[11px] text-secondary-dark">
					<span className="material-symbols-outlined text-[14px]">warning</span>
					<span>{activity.note}</span>
				</div>
			)}

			{/* Price */}
			<span
				className={`mt-4 self-start ${badgeBg} px-3 py-1 font-mono text-xs font-semibold text-white`}
			>
				{t("pages.schedules.cardPrice", { price: activity.price })}
			</span>
		</a>
	);
}

/* === Helpers === */

function InfoRow({ text }: Readonly<{ text: string }>) {
	return (
		<li className="flex items-start gap-2 border-b border-outline pb-2 text-body-md text-on-surface-variant last:border-b-0">
			<span className="material-symbols-outlined mt-0.5 text-[14px] text-primary">
				check_circle
			</span>
			<span>{text}</span>
		</li>
	);
}

/** Formats a number dropping trailing zero decimals (20.00 -> "20", 12.50 -> "12.5"). */
function formatPercent(value: number): string {
	return Number(value).toString();
}

function formatBirthYears(years: number[]): string {
	if (years.length === 0) return "";
	const sorted = [...years].sort((a, b) => a - b);
	if (sorted.length === 1) return String(sorted[0]);

	const isConsecutive = sorted.every((y, i) => i === 0 || y === (sorted[i - 1] ?? 0) + 1);
	if (isConsecutive) return `${sorted[0]}-${sorted.at(-1)}`;

	const ranges: string[] = [];
	const first = sorted[0];
	if (first === undefined) return "";
	let start = first;
	let end = first;

	for (let i = 1; i < sorted.length; i++) {
		const current = sorted[i];
		if (current === undefined) break;
		if (current === end + 1) {
			end = current;
		} else {
			ranges.push(start === end ? String(start) : `${start}-${end}`);
			start = current;
			end = current;
		}
	}
	ranges.push(start === end ? String(start) : `${start}-${end}`);

	return ranges.join(", ");
}
