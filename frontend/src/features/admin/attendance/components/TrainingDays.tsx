import type { AdminTraining } from "@/api/adminAttendance";
import { Badge } from "@/components/ui";
import { lisbonParts } from "@/features/coach/calendar/calendarDates";
import { dayTitle } from "@/features/coach/components/CalendarAgenda";
import { DayCard, SessionLink } from "@/features/coach/components/DayCard";
import { t } from "@/i18n";

interface TrainingDaysProps {
	/** In the order they are shown. */
	readonly trainings: readonly AdminTraining[];
	/** Today, yyyy-mm-dd. */
	readonly today: string;
	/** The list's own address, for the sheet to come back to it as it was. */
	readonly from: string;
}

/** Trainings of every team in a card per day; each opens its attendance sheet. */
export function TrainingDays({ trainings, today, from }: TrainingDaysProps) {
	const days = new Map<string, AdminTraining[]>();
	for (const training of trainings) {
		const day = lisbonParts(training.startsAt).date;
		days.set(day, [...(days.get(day) ?? []), training]);
	}
	return (
		<div className="space-y-5">
			{[...days].map(([day, list]) => (
				<DayCard
					key={day}
					id={`trainings-${day}`}
					title={
						day === today ? t("admin.attendance.today", { day: dayTitle(day) }) : dayTitle(day)
					}
				>
					{list.map((training) => (
						<li key={training.eventId}>
							<SessionLink
								to={`/admin/presencas/${training.teamId}/${training.eventId}`}
								state={{ from }}
								startsAt={training.startsAt}
								endsAt={training.endsAt}
								title={training.teamName}
								detail={[training.sport, training.location]}
								badge={<TrainingBadge training={training} coming={day > today} />}
							/>
						</li>
					))}
				</DayCard>
			))}
		</div>
	);
}

function TrainingBadge({
	training,
	coming,
}: Readonly<{ training: AdminTraining; coming: boolean }>) {
	if (training.attendance) {
		return (
			<Badge variant="navy">
				{t("coach.presences.strip.done", {
					present: String(training.attendance.present),
					total: String(training.attendance.total),
				})}
			</Badge>
		);
	}
	return coming ? (
		<Badge variant="gray">{t("coach.presences.strip.next")}</Badge>
	) : (
		<Badge variant="amber">{t("admin.attendance.unmarked")}</Badge>
	);
}
