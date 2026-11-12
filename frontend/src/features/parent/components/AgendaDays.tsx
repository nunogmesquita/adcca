import type { PortalCalendar, PortalCalendarEntry } from "@/api/parentPortal";
import { Avatar, Badge, Icon } from "@/components/ui";
import { t } from "@/i18n";
import { parseLocalDate } from "@/utils/dateUtils";
import { initials } from "@/utils/initials";

interface AgendaDaysProps {
	calendar: PortalCalendar;
	/** Only these children's entries; all when undefined. */
	athleteId?: string;
	/** Lists every day of the range, the empty ones too (the week view). */
	showEmptyDays?: boolean;
}

const LISBON = "Europe/Lisbon";

function dayOf(instant: string): string {
	return new Date(instant).toLocaleDateString("sv-SE", { timeZone: LISBON });
}

function timeOf(instant: string): string {
	return new Date(instant).toLocaleTimeString("pt-PT", {
		timeZone: LISBON,
		hour: "2-digit",
		minute: "2-digit",
	});
}

function daysBetween(from: string, to: string): string[] {
	const days: string[] = [];
	for (let d = parseLocalDate(from); dayKey(d) <= to; d.setDate(d.getDate() + 1))
		days.push(dayKey(d));
	return days;
}

function dayKey(date: Date): string {
	return `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, "0")}-${String(date.getDate()).padStart(2, "0")}`;
}

function dayTitle(day: string): string {
	const label = parseLocalDate(day).toLocaleDateString("pt-PT", {
		weekday: "long",
		day: "numeric",
		month: "long",
	});
	return label.charAt(0).toUpperCase() + label.slice(1);
}

/** A family's agenda, day by day: trainings, games and meetings, and the days off. */
export function AgendaDays({
	calendar,
	athleteId,
	showEmptyDays = false,
}: Readonly<AgendaDaysProps>) {
	const entries = calendar.entries.filter(
		(entry) => !athleteId || entry.athletes.some((a) => a.id === athleteId),
	);
	const byDay = new Map<string, PortalCalendarEntry[]>();
	for (const entry of entries) {
		const day = dayOf(entry.startsAt);
		byDay.set(day, [...(byDay.get(day) ?? []), entry]);
	}
	const days = showEmptyDays ? daysBetween(calendar.from, calendar.to) : [...byDay.keys()].sort();

	return (
		<div className="space-y-4">
			{days.map((day) => {
				const list = byDay.get(day) ?? [];
				const off = calendar.blackouts.filter((b) => b.startDate <= day && b.endDate >= day);
				return (
					<section key={day} aria-label={dayTitle(day)} className="space-y-1.5">
						<h3 className="text-sm font-semibold text-on-surface-variant">{dayTitle(day)}</h3>
						{off.map((b) => (
							<p
								key={b.name}
								className="flex items-center gap-2 rounded-xl bg-surface-container px-4 py-3 text-sm"
							>
								<Icon name="event_busy" className="text-on-surface-variant" />
								{t("parent.agenda.holiday", { name: b.name, activities: b.activities.join(", ") })}
							</p>
						))}
						{list.length > 0 && (
							<ul className="divide-y divide-border rounded-xl border border-border bg-surface">
								{list.map((entry) => (
									<AgendaEntry key={`${entry.title}-${entry.startsAt}`} entry={entry} />
								))}
							</ul>
						)}
						{list.length === 0 && off.length === 0 && (
							<p className="rounded-xl border border-dashed border-outline bg-surface px-4 py-3 text-sm text-text-light">
								{t("parent.agenda.nothing")}
							</p>
						)}
					</section>
				);
			})}
		</div>
	);
}

function AgendaEntry({ entry }: Readonly<{ entry: PortalCalendarEntry }>) {
	const title = entry.game
		? t("parent.agenda.gameAgainst", { opponent: entry.game.opponent })
		: entry.title;
	const timing = [
		entry.game ? null : t("parent.agenda.until", { time: timeOf(entry.endsAt) }),
		entry.location,
	]
		.filter(Boolean)
		.join(", ");
	return (
		<li className="grid grid-cols-[3.5rem_1fr_auto] items-center gap-3 px-4 py-3">
			<span className="text-sm font-semibold tabular-nums text-on-surface">
				{timeOf(entry.startsAt)}
			</span>
			<div className="min-w-0">
				<p className="flex flex-wrap items-center gap-2 text-sm font-medium text-on-surface">
					{title}
					{entry.game && (
						<Badge variant={entry.game.homeAway === "HOME" ? "green" : "blue"}>
							{t(entry.game.homeAway === "HOME" ? "parent.agenda.home" : "parent.agenda.away")}
						</Badge>
					)}
				</p>
				{/* A game has only a start time, so only its place is listed. */}
				{timing && <p className="text-xs text-text-light">{timing}</p>}
				{entry.game?.competition && (
					<p className="text-xs text-text-light">
						{entry.game.competition}
						{entry.game.resultsUrl && (
							<>
								{" · "}
								<a
									href={entry.game.resultsUrl}
									target="_blank"
									rel="noopener noreferrer"
									className="font-medium text-primary hover:underline"
								>
									{t("parent.agenda.results")}
								</a>
							</>
						)}
					</p>
				)}
			</div>
			<ul className="flex -space-x-2">
				{entry.athletes.map((athlete) => (
					<li
						key={athlete.id}
						role="img"
						aria-label={athlete.name}
						title={athlete.name}
						className="rounded-full ring-2 ring-surface"
					>
						<Avatar initial={initials(athlete.name)} photoUrl={athlete.photoUrl} alt="" size="sm" />
					</li>
				))}
			</ul>
		</li>
	);
}
