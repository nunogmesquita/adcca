import type React from "react";
import { Fragment, useMemo, useState } from "react";
import { Button, ButtonLink, PageHero } from "@/components/ui";
import { ActivityCard, enrollmentLink } from "@/features/activities/ActivityCard";
import { availableBirthYears } from "@/features/activities/activityFinder";
import { useActiveSeason } from "@/hooks/useActiveSeason";
import { useSchedulesContent } from "@/hooks/useSchedulesContent";
import { t } from "@/i18n";
import type { ActivityResponse } from "../api/client";
import { schoolYearLabel } from "../data/constants";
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

	const allBirthYears = useMemo(() => availableBirthYears(activities), [activities]);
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
					<ButtonLink to="/inscricoes" variant="secondary" size="lg">
						{t("pages.schedules.heroCta")}
						<span className="material-symbols-outlined text-[18px]" aria-hidden="true">
							arrow_forward
						</span>
					</ButtonLink>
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
						<span className="text-label">{t("pages.schedules.filterNotice")}</span>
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
						<h3 className="text-label mb-4 text-on-surface">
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
						<span className="material-symbols-outlined text-[48px] text-navy" aria-hidden="true">
							event_available
						</span>
						<div>
							<h2 className="text-headline-lg text-navy">
								{t("pages.schedules.seasonStartTitle")}
							</h2>
							<p className="text-body-md text-navy/80">{t("pages.schedules.seasonStartDesc")}</p>
						</div>
					</div>
					<ButtonLink to="/inscricoes" variant="dark" size="lg">
						{t("pages.schedules.seasonStartCta")}
					</ButtonLink>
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
			<span className="text-label text-[10px] text-on-surface-variant">{label}</span>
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
	return (
		<div className="grid grid-cols-1 gap-6 sm:grid-cols-2 lg:grid-cols-3">
			{activities.map((activity, i) => {
				const showSubtitle = activity.sport !== activities[i - 1]?.sport;
				const prefix =
					variant === "hoopi"
						? t("pages.schedules.hoopiPrefix", { sport: activity.sport })
						: activity.sport;
				return (
					<Fragment key={activity.id}>
						{showSubtitle && (
							<h2 className="col-span-full mb-2 mt-8 flex items-center gap-3">
								<span
									className={`h-[2px] w-8 ${variant === "hoopi" ? "bg-secondary" : "bg-primary"}`}
									aria-hidden="true"
								/>
								<span className="text-label text-on-surface">{prefix}</span>
							</h2>
						)}
						<ActivityCard
							activity={activity}
							tone={variant}
							enrollTo={enrollmentLink(activity.id)}
						/>
					</Fragment>
				);
			})}
		</div>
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
