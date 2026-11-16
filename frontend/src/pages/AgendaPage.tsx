import { useState } from "react";
import { PageHero } from "@/components/ui";
import { byDay, clampWeek, dayHeading, seasonWeeks, weekRange } from "@/features/agenda/agendaView";
import { AgendaGameRow } from "@/features/agenda/components/AgendaGameRow";
import { useAgenda } from "@/features/agenda/useAgenda";
import { addDays, startOfWeek } from "@/features/coach/calendar/calendarDates";
import { t } from "@/i18n";
import { todayIso } from "@/utils/dateUtils";

type Sport = "" | "Futsal" | "Voleibol";

const SPORTS: { id: Sport; label: string }[] = [
	{ id: "", label: t("agenda.allSports") },
	{ id: "Futsal", label: "Futsal" },
	{ id: "Voleibol", label: "Voleibol" },
];

const chevron = (path: string) => (
	<svg
		width="20"
		height="20"
		viewBox="0 0 24 24"
		fill="none"
		stroke="currentColor"
		strokeWidth="2.2"
		aria-hidden="true"
	>
		<path d={path} />
	</svg>
);

/** The full agenda: week by week, every game with its time or result, filtered by sport. */
export function AgendaPage() {
	const thisWeek = startOfWeek(todayIso());
	const season = seasonWeeks(todayIso());
	// In August this week is outside the season, so the agenda opens on its first week.
	const homeWeek = clampWeek(thisWeek, season);
	const [week, setWeekRaw] = useState(homeWeek);
	const setWeek = (next: string) => setWeekRaw(clampWeek(next, season));
	const atStart = week <= season.first;
	const atEnd = week >= season.last;
	const [sport, setSport] = useState<Sport>("");
	const agenda = useAgenda(week, sport || undefined);
	const today = todayIso();
	const days = byDay(agenda.data?.games ?? []);
	const navButton =
		"grid size-11 place-items-center rounded border border-outline bg-surface text-navy-ink hover:bg-surface-dim disabled:opacity-40 disabled:hover:bg-surface";

	return (
		<div>
			<PageHero
				image="/images/futsal/futsal10.jpeg"
				title={t("agenda.title")}
				subtitle={t("agenda.intro")}
				height="short"
			/>
			<div className="bg-surface-dim pb-20">
				<div className="container max-w-4xl space-y-6">
					<div className="flex flex-wrap items-center justify-between gap-3 pt-6">
						<div className="flex items-center gap-2">
							<button
								type="button"
								aria-label={t("agenda.previousWeek")}
								className={navButton}
								disabled={atStart}
								onClick={() => setWeek(addDays(week, -7))}
							>
								{chevron("M15 5l-7 7 7 7")}
							</button>
							<div className="min-w-36 text-center" aria-live="polite">
								<p className="font-display text-2xl font-extrabold leading-none text-navy-ink">
									{weekRange(week, addDays(week, 6))}
								</p>
								{week === thisWeek && (
									<p className="text-sm text-text-light">{t("agenda.thisWeek")}</p>
								)}
							</div>
							<button
								type="button"
								aria-label={t("agenda.nextWeek")}
								className={navButton}
								disabled={atEnd}
								onClick={() => setWeek(addDays(week, 7))}
							>
								{chevron("M9 5l7 7-7 7")}
							</button>
							{week !== homeWeek && (
								<button
									type="button"
									onClick={() => setWeek(homeWeek)}
									className="ml-1 min-h-11 rounded border border-outline bg-surface px-3 text-sm font-semibold text-navy-ink"
								>
									{t("agenda.thisWeek")}
								</button>
							)}
						</div>
						<fieldset className="flex">
							<legend className="sr-only">{t("agenda.sport")}</legend>
							{SPORTS.map((option, i) => (
								<button
									key={option.id || "all"}
									type="button"
									aria-pressed={sport === option.id}
									onClick={() => setSport(option.id)}
									className={`-ml-px min-h-11 border px-4 text-sm font-semibold first:ml-0 ${
										i === 0 ? "rounded-l" : ""
									} ${i === SPORTS.length - 1 ? "rounded-r" : ""} ${
										sport === option.id
											? "border-navy bg-navy text-white dark:border-secondary dark:bg-secondary dark:text-navy"
											: "border-outline bg-surface text-navy-ink hover:bg-surface-dim"
									}`}
								>
									{option.label}
								</button>
							))}
						</fieldset>
					</div>

					{agenda.status === "error" && (
						<p className="text-base text-status-danger-text">{t("agenda.loadError")}</p>
					)}
					{agenda.status === "ready" && days.length === 0 && (
						<div className="flex flex-wrap items-center gap-3 rounded-md border border-border bg-surface p-6 text-base">
							{sport ? t("agenda.emptyWeek", { sport }) : t("agenda.emptyWeekAll")}
							{!atEnd && (
								<button
									type="button"
									onClick={() => setWeek(addDays(week, 7))}
									className="min-h-11 rounded border border-outline px-3 text-sm font-semibold text-navy-ink"
								>
									{t("agenda.showNextWeek")}
								</button>
							)}
						</div>
					)}
					{days.map(({ date, games }) => (
						<section key={date} aria-labelledby={`dia-${date}`}>
							<h2
								id={`dia-${date}`}
								className="mb-2 flex items-baseline gap-3 text-lg font-bold text-navy-ink"
							>
								{dayHeading(date)}
								{date === today && (
									<span className="text-sm font-bold text-primary">{t("agenda.today")}</span>
								)}
							</h2>
							<ul className="divide-y divide-border rounded-md border border-border bg-surface px-4 md:px-5">
								{games.map((game) => (
									<li key={game.id}>
										<AgendaGameRow game={game} withSport={sport === ""} withMap />
									</li>
								))}
							</ul>
						</section>
					))}
				</div>
			</div>
		</div>
	);
}
