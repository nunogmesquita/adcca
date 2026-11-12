import { useEffect, useState } from "react";
import type { TeamEvent } from "@/api/coachCalendar";
import { fetchPhysicalOverview, type PhysicalAthlete } from "@/api/coachPhysical";
import { t } from "@/i18n";
import { shortName } from "@/utils/shortName";
import { lisbonParts } from "../calendar/calendarDates";
import { gameResultLine, gameTitle } from "../calendar/eventStyle";
import { AvailabilityBadge } from "./AvailabilityBadge";
import { dayTitle } from "./CalendarAgenda";

interface UtContextPanelProps {
	readonly teamId: string;
	/** The day of the session. */
	readonly day: string;
	readonly events: readonly TeamEvent[];
}

/** What a coach reads before planning: the games around the session and who can train. */
export function UtContextPanel({ teamId, day, events }: UtContextPanelProps) {
	const [squad, setSquad] = useState<PhysicalAthlete[] | null>(null);

	useEffect(() => {
		let cancelled = false;
		fetchPhysicalOverview(teamId)
			.then((athletes) => !cancelled && setSquad(athletes))
			.catch(() => undefined);
		return () => {
			cancelled = true;
		};
	}, [teamId]);

	const games = events.filter((e) => e.type === "GAME");
	const last = games.filter((e) => lisbonParts(e.startsAt).date < day && gameResultLine(e)).at(-1);
	const next = games.find((e) => lisbonParts(e.startsAt).date >= day);
	const out = squad?.filter((a) => a.injury !== null) ?? [];
	const rows: [string, string | null | undefined][] = [
		[t("coach.yearPlan.lastGame"), last && gameResultLine(last)],
		[
			t("coach.plan.nextGame"),
			next?.game && `${dayTitle(lisbonParts(next.startsAt).date)}, ${gameTitle(next.game)}`,
		],
		[
			t("coach.plan.available"),
			squad &&
				t("coach.plan.availableOf", {
					available: String(squad.length - out.length),
					total: String(squad.length),
				}),
		],
	];

	return (
		<section className="space-y-2 border border-border bg-surface p-3.5">
			<h2 className="text-base font-semibold text-on-surface">{t("coach.plan.context")}</h2>
			<dl className="space-y-1 text-sm">
				{rows
					.filter(([, value]) => value)
					.map(([label, value]) => (
						<div key={label} className="flex justify-between gap-3">
							<dt className="text-text-light">{label}</dt>
							<dd className="text-right font-medium text-on-surface">{value}</dd>
						</div>
					))}
			</dl>
			{out.length > 0 && (
				<ul className="space-y-1 text-sm">
					{out.map((athlete) => (
						<li key={athlete.athleteId} className="flex items-center justify-between gap-2">
							<span className="min-w-0 truncate text-on-surface">{shortName(athlete.name)}</span>
							<AvailabilityBadge injury={athlete.injury} />
						</li>
					))}
				</ul>
			)}
		</section>
	);
}
