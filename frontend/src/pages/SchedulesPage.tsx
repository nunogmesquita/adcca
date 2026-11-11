import { Fragment, useMemo } from "react";
import { useSearchParams } from "react-router";
import { SelectField } from "@/components/form";
import { Button, ButtonLink, CheckList, NextStep, PageHero, Section } from "@/components/ui";
import { ActivityCard } from "@/features/activities/ActivityCard";
import { availableBirthYears, sortBySportThenAge } from "@/features/activities/activityFinder";
import { enrollmentLink } from "@/features/enrollment/activityPreselection";
import { useActiveSeason } from "@/hooks/useActiveSeason";
import { usePageMeta } from "@/hooks/usePageMeta";
import { useSchedulesContent } from "@/hooks/useSchedulesContent";
import { t } from "@/i18n";
import { todayIso } from "@/utils/dateUtils";
import { formatPercent } from "@/utils/formatPercent";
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
	usePageMeta({
		title: t("pages.schedules.heroTitle"),
		description: t("pages.schedules.subtitle"),
	});
	const { season } = useActiveSeason();
	const s = season ?? "";
	const { activities, loading } = usePublicActivities();
	const { content } = useSchedulesContent();
	// Filters live in the URL, so a filtered view can be shared and Modalidades can link to a sport.
	const [params, setParams] = useSearchParams();
	const birthYear = params.get("ano") ?? "";
	const schoolYear = params.get("escolar") ?? "";
	const sport = params.get("modalidade") ?? "";

	function setFilter(key: "ano" | "escolar" | "modalidade", value: string) {
		setParams(
			(current) => {
				const next = new URLSearchParams(current);
				if (value) next.set(key, value);
				else next.delete(key);
				return next;
			},
			{ replace: true },
		);
	}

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
		return sortBySportThenAge(activities).filter((a) => {
			const matchBirth = !birthYear || a.birthYears.includes(Number(birthYear));
			const matchSchool = !schoolYear || a.schoolYears.includes(schoolYear);
			const matchSport = !sport || a.sport === sport;
			return matchBirth && matchSchool && matchSport;
		});
	}, [activities, birthYear, schoolYear, sport]);

	// The "season starts in September" band only makes sense before the first training.
	const seasonStarted = useMemo(() => {
		const first = activities
			.map((a) => a.startDate)
			.filter((d): d is string => !!d)
			.sort()[0];
		return first !== undefined && first <= todayIso();
	}, [activities]);

	const regularActivities = filtered.filter((a) => a.program === "Regular");
	const hoopiActivities = filtered.filter((a) => a.program === "Hoopi");
	const activeFilters = [birthYear, schoolYear, sport].filter(Boolean).length;

	function resetFilters() {
		setParams(new URLSearchParams(), { replace: true });
	}

	const infoItems = [
		...(content.siblingDiscount > 0
			? [
					t("pages.schedules.discountSibling", {
						percent: formatPercent(content.siblingDiscount),
					}),
				]
			: []),
		...(content.multiActivityDiscount > 0
			? [
					t("pages.schedules.discountMultiActivity", {
						percent: formatPercent(content.multiActivityDiscount),
					}),
				]
			: []),
		...feeRows.map((row) =>
			t("pages.schedules.feeRow", {
				sports: row.sports.join(", "),
				total: formatPercent(row.total),
			}),
		),
		...content.infoItems,
	];

	const filters = (
		<div className="grid grid-cols-1 items-end gap-4 sm:grid-cols-3 lg:grid-cols-[repeat(3,minmax(0,15rem))_auto]">
			<SelectField
				label={t("pages.schedules.filterBirthYear")}
				value={birthYear}
				onChange={(v) => setFilter("ano", v)}
				nullable
				nullLabel={t("common.all")}
				options={allBirthYears.map((y) => ({ value: String(y), label: String(y) }))}
			/>
			<SelectField
				label={t("pages.schedules.filterSchoolYear")}
				value={schoolYear}
				onChange={(v) => setFilter("escolar", v)}
				nullable
				nullLabel={t("common.all")}
				options={allSchoolYears.map((y) => ({ value: y, label: schoolYearLabel(y) }))}
			/>
			<SelectField
				label={t("pages.schedules.filterSport")}
				value={sport}
				onChange={(v) => setFilter("modalidade", v)}
				nullable
				nullLabel={t("common.allFeminine")}
				options={allSports.map((v) => ({ value: v, label: v }))}
			/>
			{activeFilters > 0 && (
				<Button variant="ghost" onClick={resetFilters} className="justify-self-start">
					{t("common.clearFilters")}
				</Button>
			)}
		</div>
	);

	return (
		<div>
			<PageHero
				image="/images/voleibol/voleibol6.jpg"
				label={s ? t("pages.schedules.heroLabel", { season: s }) : undefined}
				title={t("pages.schedules.heroTitle")}
				subtitle={t("pages.schedules.subtitle")}
				aside={
					<ButtonLink to="/inscricoes" variant="primary" size="lg">
						{t("pages.schedules.heroCta")}
						<span className="material-symbols-outlined text-[20px]" aria-hidden="true">
							arrow_forward
						</span>
					</ButtonLink>
				}
			/>

			{loading ? (
				<Section>
					<p className="text-body-md text-text-muted">{t("common.loading")}</p>
				</Section>
			) : activities.length === 0 ? (
				<Section>
					<div className="max-w-2xl border-l-4 border-secondary bg-surface-dim p-6">
						<p className="text-headline-sm text-on-surface">
							{t("pages.schedules.comingSoonTitle", { season: s })}
						</p>
						<p className="text-body-md mt-2 text-on-surface-variant">
							{t("pages.schedules.comingSoonText")}
						</p>
					</div>
				</Section>
			) : (
				<>
					{/* Filters: a pinned bar on larger screens, a collapsible panel on phones */}
					<div className="border-b border-outline bg-surface md:sticky md:top-20 md:z-30 md:bg-surface/95 md:backdrop-blur-md">
						<div className="container py-4 md:py-5">
							<details className="group md:hidden">
								<summary className="flex min-h-11 cursor-pointer list-none items-center justify-between font-semibold text-on-surface">
									<span className="inline-flex items-center gap-2">
										<span className="material-symbols-outlined text-[20px]" aria-hidden="true">
											tune
										</span>
										{activeFilters > 0
											? t("pages.schedules.filtersActive", { count: activeFilters })
											: t("pages.schedules.filters")}
									</span>
									<span
										className="material-symbols-outlined transition-transform group-open:rotate-180 motion-reduce:transition-none"
										aria-hidden="true"
									>
										expand_more
									</span>
								</summary>
								<div className="pt-4">{filters}</div>
							</details>
							<div className="hidden md:block">{filters}</div>
						</div>
					</div>

					<Section tone="dim" spacing="md">
						<p className="text-body-sm mb-2 text-text-muted" aria-live="polite">
							{activeFilters > 0
								? t("pages.schedules.showingFiltered", { count: filtered.length })
								: t("pages.schedules.showingAll", { count: filtered.length })}{" "}
							{t("pages.schedules.filterNotice")}
						</p>

						{regularActivities.length > 0 && (
							<ActivityGrid activities={regularActivities} variant="regular" />
						)}
						{hoopiActivities.length > 0 && (
							<ActivityGrid activities={hoopiActivities} variant="hoopi" />
						)}

						{filtered.length === 0 && (
							<div className="mt-6 max-w-xl border border-outline bg-surface p-6">
								<p className="text-headline-sm text-on-surface">
									{t("pages.schedules.emptyTitle")}
								</p>
								<p className="text-body-md mt-2 text-on-surface-variant">
									{t("pages.schedules.noActivities")}
								</p>
								<Button variant="outline" onClick={resetFilters} className="mt-4">
									{t("common.clearFilters")}
								</Button>
							</div>
						)}
					</Section>
				</>
			)}

			{infoItems.length > 0 && (
				<Section title={t("pages.schedules.importantInfo")} titleStyle="plain" spacing="md">
					<CheckList items={infoItems} className="max-w-4xl text-on-surface" />
				</Section>
			)}

			{!seasonStarted && (
				<NextStep
					title={t("pages.schedules.seasonStartTitle")}
					description={t("pages.schedules.seasonStartDesc")}
					actions={[{ label: t("pages.schedules.seasonStartCta"), to: "/inscricoes" }]}
				/>
			)}
		</div>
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
						<ActivityCard activity={activity} tone={variant} enrollTo={enrollmentLink(activity)} />
					</Fragment>
				);
			})}
		</div>
	);
}

/* === Helpers === */
