import { Link } from "react-router";
import type { CoachSession } from "@/api/coachSessions";
import { Alert, Badge, EmptyState, Icon, LoadingState } from "@/components/ui";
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
 * Everything the coach has on across their teams, today first: each training one tap from its
 * attendance sheet, each game from its page (or its call-up while it has none), and the rest from
 * the week's plan. A card per day, titled inside so it starts level with the alerts beside it, with
 * a big row per event so it works with a thumb in a gym.
 */
export function TodaySessions({ sessions, error, today }: TodaySessionsProps) {
	if (error) return <Alert>{error}</Alert>;
	if (!sessions) return <LoadingState />;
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
				<section
					key={day}
					aria-labelledby={`sessions-${day}`}
					className="overflow-hidden rounded-xl border border-border bg-surface"
				>
					<h3
						id={`sessions-${day}`}
						className="border-b border-border bg-surface-dim px-3 py-2 text-sm font-semibold text-on-surface first-letter:uppercase"
					>
						{day === today ? t("coach.dashboard.sessionsToday") : dayTitle(day)}
					</h3>
					<ul className="divide-y divide-border">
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

/** Where a row goes, what its second line says, and the badge at its end. */
function rowParts(session: CoachSession, past: boolean) {
	const team = `/treinador/equipas/${session.teamId}`;
	if (session.type === "TRAINING") {
		return {
			to: `${team}/presencas/${session.eventId}`,
			detail: [session.title, session.location],
			badge: session.attendanceTaken ? (
				<Badge variant="green">{t("coach.dashboard.attendanceTaken")}</Badge>
			) : (
				<Badge variant={past ? "amber" : "gray"}>{t("coach.dashboard.attendanceOpen")}</Badge>
			),
		};
	}
	const game = session.game;
	if (session.type === "GAME" && game) {
		const page = `${team}/jogos/${session.eventId}`;
		return {
			to: game.callUpDone ? page : `${page}/convocatoria`,
			detail: [
				t("coach.games.vs", { opponent: game.opponent }),
				t(game.homeAway === "HOME" ? "coach.games.home" : "coach.games.away"),
				session.location,
			],
			badge: game.callUpDone ? (
				<Badge variant="gray">{t("coach.dashboard.openGame")}</Badge>
			) : (
				<Badge variant="amber">{t("coach.dashboard.callUpToMake")}</Badge>
			),
		};
	}
	return {
		to: `${team}/planos/microciclo`,
		detail: [session.title, session.location],
		badge: <Badge variant="gray">{t(`coach.calendar.type.${session.type}`)}</Badge>,
	};
}

function SessionRow({ session, past }: Readonly<{ session: CoachSession; past: boolean }>) {
	const start = lisbonParts(session.startsAt).time;
	const end = lisbonParts(session.endsAt).time;
	const { to, detail, badge } = rowParts(session, past);
	return (
		<Link
			to={to}
			className="flex min-h-16 items-center gap-3 p-3 transition hover:bg-surface-dim focus-visible:outline-2 focus-visible:outline-offset-[-2px] focus-visible:outline-primary"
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
					{detail.filter(Boolean).join(" · ")}
				</span>
			</span>
			{badge}
			<Icon name="chevron_right" className="text-text-light" />
		</Link>
	);
}
