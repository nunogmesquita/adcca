import { useEffect, useRef } from "react";
import { Link } from "react-router";
import type { TeamEvent } from "@/api/coachCalendar";
import { t } from "@/i18n";
import { dayTitle } from "@/utils/dateUtils";
import { type TrainingState, trainingDay, trainingState } from "../attendance/trainings";

const shortFormat = new Intl.DateTimeFormat("pt-PT", {
	weekday: "short",
	month: "short",
	timeZone: "UTC",
});

/** "sex" and "dez" for a "YYYY-MM-DD" day. */
function shortParts(day: string) {
	const parts = shortFormat.formatToParts(new Date(`${day}T00:00:00Z`));
	const of = (type: string) =>
		(parts.find((p) => p.type === type)?.value ?? "").replace(".", "").slice(0, 3);
	return { weekday: of("weekday"), month: of("month") };
}

interface SessionStripProps {
	/** Earliest first. */
	readonly trainings: readonly TeamEvent[];
	readonly selectedId: string | undefined;
	readonly today: string;
	/** The address of a training's sheet. */
	readonly hrefOf: (training: TeamEvent) => string;
}

const TONES: Record<TrainingState, string> = {
	done: "border-outline bg-surface text-on-surface",
	todo: "border-status-warning-text bg-surface text-on-surface",
	next: "border-outline bg-surface-dim text-on-surface",
};

/**
 * The team's trainings as one row of days to swipe through, the open one in view. Under each day:
 * how many came, "Marcar" when attendance is missing, or "Em breve" for one still to come.
 */
export function SessionStrip({ trainings, selectedId, today, hrefOf }: SessionStripProps) {
	const nav = useRef<HTMLElement>(null);

	// biome-ignore lint/correctness/useExhaustiveDependencies: re-run when another day opens
	useEffect(() => {
		nav.current
			?.querySelector<HTMLElement>('[aria-current="page"]')
			?.scrollIntoView?.({ inline: "center", block: "nearest" });
	}, [selectedId]);

	return (
		<nav
			ref={nav}
			aria-label={t("coach.presences.trainings")}
			className="-mx-4 flex gap-1.5 overflow-x-auto px-4 pb-2 [scrollbar-width:thin] md:mx-0 md:px-0"
		>
			{trainings.map((training) => {
				const state = trainingState(training, today);
				const day = trainingDay(training);
				const { weekday, month } = shortParts(day);
				const picked = training.id === selectedId;
				const counts = {
					present: String(training.attendance?.present ?? 0),
					total: String(training.attendance?.total ?? 0),
				};
				let mark = "text-text-light";
				if (picked) mark = "";
				else if (state === "todo") mark = "font-bold text-status-warning-text";
				return (
					<Link
						key={training.id}
						to={hrefOf(training)}
						replace
						aria-current={picked ? "page" : undefined}
						aria-label={t(`coach.presences.stripLabel.${state}`, { day: dayTitle(day), ...counts })}
						className={`flex min-h-20 w-[4.25rem] shrink-0 flex-col items-center justify-center gap-0.5 border px-0.5 py-1.5 text-xs transition focus-visible:outline-2 focus-visible:outline-offset-[-2px] focus-visible:outline-primary ${
							picked ? "border-navy-fill bg-navy-fill text-on-navy-fill" : TONES[state]
						}`}
					>
						<span className="first-letter:uppercase">{weekday}</span>
						<span className="font-display text-[1.6rem] font-extrabold leading-none">
							{Number(day.slice(8))}
						</span>
						<span>{month}</span>
						<span className={mark}>{t(`coach.presences.strip.${state}`, counts)}</span>
					</Link>
				);
			})}
		</nav>
	);
}
