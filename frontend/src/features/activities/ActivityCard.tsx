import type { ActivityResponse } from "@/api/client";
import { ButtonLink } from "@/components/ui";
import { weekdayLabel } from "@/data/constants";
import { t } from "@/i18n";
import { formatBirthYears } from "./formatBirthYears";

interface ActivityCardProps {
	readonly activity: ActivityResponse;
	/** "hoopi" marks the Hoopi programme in orange instead of red. */
	readonly tone?: "regular" | "hoopi";
	/** Where "Inscrever" leads; the button is left out when not set. */
	readonly enrollTo?: string;
	readonly headingLevel?: "h3" | "h4";
}

/** One activity (sport + level): who it is for, when and where it trains, and its price. */
export function ActivityCard({
	activity,
	tone = "regular",
	enrollTo,
	headingLevel: Heading = "h3",
}: ActivityCardProps) {
	const accent = tone === "hoopi" ? "text-secondary-ink" : "text-primary";
	const years = formatBirthYears(activity.birthYears);

	return (
		<article className="flex w-full flex-col border border-outline bg-surface p-5 transition-colors hover:border-primary/40 sm:p-6">
			<header className="flex items-start justify-between gap-3">
				<div className="min-w-0">
					<p className={`text-label ${accent}`}>{activity.sport}</p>
					<Heading className="text-headline-sm mt-1 text-on-surface">{activity.level}</Heading>
				</div>
				{years && (
					<span className="text-label shrink-0 whitespace-nowrap bg-surface-dim px-2 py-1 text-on-surface-variant">
						{t("components.activityCard.bornIn", { years })}
					</span>
				)}
			</header>

			<ul className="mt-5 flex flex-col">
				{activity.schedule.map((slot) => (
					<li
						key={`${slot.weekday}-${slot.startTime}`}
						className="text-body-sm flex flex-wrap items-baseline gap-x-4 gap-y-1 border-b border-outline/60 py-2.5 last:border-b-0"
					>
						<span className="w-24 font-semibold text-on-surface">{weekdayLabel(slot.weekday)}</span>
						<span className="tabular-nums text-on-surface">
							{slot.startTime}–{slot.endTime}
						</span>
						<span className="ml-auto text-text-muted">{activity.location}</span>
					</li>
				))}
			</ul>

			{activity.coach && (
				<p className="text-body-sm mt-3 flex items-center gap-2 text-text-muted">
					<span className="material-symbols-outlined text-[16px]" aria-hidden="true">
						sports
					</span>
					{activity.coach}
				</p>
			)}

			{activity.note && (
				<p className="text-body-sm mt-3 flex items-start gap-2 bg-secondary/10 p-2.5 text-secondary-ink">
					<span className="material-symbols-outlined text-[16px]" aria-hidden="true">
						info
					</span>
					{activity.note}
				</p>
			)}

			<footer className="mt-auto flex items-center justify-between gap-3 pt-5">
				<span className="text-headline-sm tabular-nums text-on-surface">
					{t("pages.schedules.cardPrice", { price: activity.price })}
				</span>
				{enrollTo && (
					<ButtonLink
						to={enrollTo}
						size="md"
						aria-label={t("components.activityCard.enrollIn", {
							activity: `${activity.sport} ${activity.level}`,
						})}
					>
						{t("components.activityCard.enroll")}
					</ButtonLink>
				)}
			</footer>
		</article>
	);
}

/** Link that starts an enrolment with this activity chosen. */
export function enrollmentLink(activityId: string): string {
	return `/inscricoes?atividade=${encodeURIComponent(activityId)}`;
}
