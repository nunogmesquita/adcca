import type { CoachSession } from "@/api/coachSessions";
import { Alert, Badge, EmptyState, LoadingState } from "@/components/ui";
import { t } from "@/i18n";
import { dayTitle } from "@/utils/dateUtils";
import { lisbonParts } from "../calendar/calendarDates";
import { DayCard, SessionLink } from "./DayCard";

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
				<DayCard
					key={day}
					id={`sessions-${day}`}
					title={day === today ? t("coach.dashboard.sessionsToday") : dayTitle(day)}
				>
					{list.map((session) => (
						<li key={session.eventId}>
							<SessionLink
								startsAt={session.startsAt}
								endsAt={session.endsAt}
								title={session.teamName}
								{...rowParts(session, day < today)}
							/>
						</li>
					))}
				</DayCard>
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
