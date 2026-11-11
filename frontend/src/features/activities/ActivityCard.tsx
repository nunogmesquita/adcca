import type { ActivityResponse } from "@/api/client";
import { ButtonLink } from "@/components/ui";
import { weekdayLabel } from "@/data/constants";
import { t } from "@/i18n";
import { money } from "@/utils/money";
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
			<header>
				<div className="flex items-center justify-between gap-3">
					<p className={`text-label min-w-0 ${accent}`}>{activity.sport}</p>
					{years && (
						<span className="text-label shrink-0 whitespace-nowrap bg-surface-dim px-2 py-1 text-on-surface-variant">
							{t("components.activityCard.bornIn", { years })}
						</span>
					)}
				</div>
				<Heading className="text-headline-sm mt-2 text-on-surface">{activity.level}</Heading>
			</header>

			<ul className="mt-5 flex flex-col">
				{activity.schedule.map((slot) => (
					<li
						key={`${slot.weekday}-${slot.startTime}`}
						className="text-body-sm flex items-baseline justify-between gap-4 border-b border-outline/60 py-2.5 last:border-b-0"
					>
						<span className="font-semibold text-on-surface">{weekdayLabel(slot.weekday)}</span>
						<span className="tabular-nums text-on-surface">
							{slot.startTime}–{slot.endTime}
						</span>
					</li>
				))}
			</ul>

			{(activity.location || activity.coach) && (
				<div className="text-body-sm mt-3 flex flex-col gap-1.5 text-text-muted">
					{activity.location && <CardMeta icon="location_on">{activity.location}</CardMeta>}
					{activity.coach && <CardMeta icon="sports">{activity.coach}</CardMeta>}
				</div>
			)}

			{activity.note && (
				<p className="text-body-sm mt-3 flex items-start gap-2 bg-secondary/10 p-2.5 text-secondary-ink">
					<span className="material-symbols-outlined mt-0.5 text-[16px]" aria-hidden="true">
						info
					</span>
					{activity.note}
				</p>
			)}

			<footer className="mt-auto flex items-center justify-between gap-3 pt-5">
				<span className="text-headline-sm tabular-nums text-on-surface">
					{t("pages.schedules.cardPrice", { price: money(activity.price) })}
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

function CardMeta({ icon, children }: Readonly<{ icon: string; children: string }>) {
	return (
		<p className="flex items-start gap-2">
			<span className="material-symbols-outlined mt-0.5 text-[16px]" aria-hidden="true">
				{icon}
			</span>
			{children}
		</p>
	);
}
