import { Link } from "react-router";
import type { CoachSession } from "@/api/coachSessions";
import { Alert, Badge, EmptyState } from "@/components/ui";
import { t } from "@/i18n";
import { lisbonParts } from "../calendar/calendarDates";
import { dayTitle } from "./CalendarAgenda";

interface TodaySessionsProps {
	/** Earliest first; null while they load. */
	readonly sessions: readonly CoachSession[] | null;
	readonly error?: string | null;
	/** Today, yyyy-mm-dd. */
	readonly today: string;
}

/**
 * The coach's next trainings across their teams, today first, each one tap from its attendance
 * sheet. A big row per training so it works with a thumb in a gym.
 */
export function TodaySessions({ sessions, error, today }: TodaySessionsProps) {
	if (error) return <Alert>{error}</Alert>;
	if (!sessions) return <p className="text-sm text-text-light">{t("common.loading")}</p>;
	if (sessions.length === 0) {
		return <EmptyState variant="card" message={t("coach.dashboard.sessionsNone")} />;
	}

	const days = new Map<string, CoachSession[]>();
	for (const session of sessions) {
		const day = lisbonParts(session.startsAt).date;
		days.set(day, [...(days.get(day) ?? []), session]);
	}

	return (
		<div className="space-y-5">
			{[...days].map(([day, list]) => (
				<section key={day} aria-labelledby={`sessions-${day}`}>
					<h3
						id={`sessions-${day}`}
						className="mb-2 text-sm font-semibold text-on-surface first-letter:uppercase"
					>
						{day === today ? t("coach.dashboard.sessionsToday") : dayTitle(day)}
					</h3>
					<ul className="space-y-2">
						{list.map((session) => (
							<li key={session.eventId}>
								<SessionRow session={session} past={day < today} />
							</li>
						))}
					</ul>
				</section>
			))}
		</div>
	);
}

function SessionRow({ session, past }: Readonly<{ session: CoachSession; past: boolean }>) {
	const start = lisbonParts(session.startsAt).time;
	const end = lisbonParts(session.endsAt).time;
	return (
		<Link
			to={`/treinador/equipas/${session.teamId}/presencas/${session.eventId}`}
			className="flex min-h-16 items-center gap-3 rounded-xl border border-border bg-surface p-3 transition hover:border-primary focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary"
		>
			<span className="w-14 shrink-0 text-center font-display text-lg leading-tight text-primary">
				{start}
				<span className="block text-xs text-text-light">{end}</span>
			</span>
			<span className="min-w-0 flex-1">
				<span className="block truncate text-sm font-semibold text-on-surface">
					{session.teamName}
				</span>
				<span className="block truncate text-xs text-text-light">
					{[session.title, session.location].filter(Boolean).join(" · ")}
				</span>
			</span>
			{session.attendanceTaken ? (
				<Badge variant="green">{t("coach.dashboard.attendanceTaken")}</Badge>
			) : (
				<Badge variant={past ? "amber" : "gray"}>{t("coach.dashboard.attendanceOpen")}</Badge>
			)}
			<span className="material-symbols-outlined text-[20px] text-text-light" aria-hidden="true">
				chevron_right
			</span>
		</Link>
	);
}
