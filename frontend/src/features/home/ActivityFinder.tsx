import { ButtonLink, ChipGroup, CourtLines } from "@/components/ui";
import { ActivityCard } from "@/features/activities/ActivityCard";
import { useActivityFinder } from "@/features/activities/activityFinder";
import { enrollmentLink } from "@/features/enrollment/activityPreselection";
import { useActiveSeason } from "@/hooks/useActiveSeason";
import { usePublicActivities } from "@/hooks/usePublicActivities";
import { pt, t } from "@/i18n";
import { whatsAppUrl } from "@/utils/contactLinks";

/** Home page: pick the child's birth year, see the activities that fit and enrol from there. */
export function ActivityFinder() {
	const { activities, loading, error } = usePublicActivities();
	const { season } = useActiveSeason();
	const { birthYears, year, setYear, matches } = useActivityFinder(activities);

	return (
		<section
			aria-labelledby="finder-title"
			className="relative isolate overflow-clip bg-surface py-16 md:py-24"
		>
			<CourtLines className="pointer-events-none absolute -right-40 top-1/2 -z-10 hidden w-[60rem] -translate-y-1/2 text-primary/[0.07] md:block" />

			<div className="container">
				<div className="max-w-2xl">
					<h2 id="finder-title" className="text-headline-xl text-on-surface">
						{t("pages.home.finder.title")}
					</h2>
					<p className="text-body-lg mt-4 text-on-surface-variant">
						{t("pages.home.finder.intro")}
					</p>
				</div>

				<div className="mt-8">
					{loading ? (
						<p className="text-body-md text-text-muted">{t("common.loading")}</p>
					) : error || birthYears.length === 0 ? (
						<NoSchedules season={season} failed={Boolean(error)} />
					) : (
						<>
							<ChipGroup
								legend={t("pages.home.finder.title")}
								hideLegend
								name="finder-birth-year"
								options={birthYears.map((y) => ({ value: String(y), label: String(y) }))}
								value={year === null ? null : String(year)}
								onChange={(v) => setYear(Number(v))}
							/>

							<div aria-live="polite" className="mt-8">
								{year === null ? (
									<p className="text-body-md text-text-muted">{t("pages.home.finder.prompt")}</p>
								) : (
									<>
										<p id="finder-results" className="text-label text-on-surface">
											{matches.length === 1
												? t("pages.home.finder.resultOne", { year })
												: t("pages.home.finder.resultMany", { count: matches.length, year })}
										</p>
										<ul
											aria-labelledby="finder-results"
											className="mt-4 grid grid-cols-1 gap-4 md:grid-cols-2 lg:grid-cols-3"
										>
											{matches.map((activity) => (
												<li key={activity.id} className="flex">
													<ActivityCard
														activity={activity}
														tone={activity.program === "Hoopi" ? "hoopi" : "regular"}
														enrollTo={enrollmentLink(activity)}
													/>
												</li>
											))}
										</ul>
									</>
								)}
							</div>

							<ButtonLink to="/horarios" variant="outline" className="mt-8">
								{t("pages.home.finder.allSchedules")}
							</ButtonLink>
						</>
					)}
				</div>
			</div>
		</section>
	);
}

function NoSchedules({ season, failed }: Readonly<{ season: string | null; failed: boolean }>) {
	const { phone1 } = pt.pages.contacts;
	return (
		<div className="max-w-2xl border-l-4 border-secondary bg-surface-dim p-6">
			<p className="text-headline-sm text-on-surface">
				{failed
					? t("pages.home.finder.errorTitle")
					: t("pages.home.finder.comingSoonTitle", { season: season ?? "" })}
			</p>
			<p className="text-body-md mt-2 text-on-surface-variant">
				{t("pages.home.finder.comingSoonText")}
			</p>
			<div className="mt-5 flex flex-wrap gap-3">
				<ButtonLink to={whatsAppUrl(phone1, t("pages.home.finder.whatsAppMessage"))}>
					{t("components.contactForm.whatsApp")}
				</ButtonLink>
				<ButtonLink to="/contactos" variant="outline">
					{t("navigation.contacts")}
				</ButtonLink>
				<ButtonLink to="/inscricoes" variant="outline">
					{t("navigation.enrollments")}
				</ButtonLink>
			</div>
		</div>
	);
}
