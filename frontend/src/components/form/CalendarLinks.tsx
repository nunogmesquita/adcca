import { t } from "@/i18n";

export interface CalendarLink {
	sport: string;
	level: string;
	link: string;
}

interface CalendarLinksProps {
	links: CalendarLink[];
}

/** A calendar page, drawn in the button's text colour. */
function CalendarIcon() {
	return (
		<svg
			viewBox="0 0 24 24"
			className="size-6 shrink-0 fill-none stroke-current"
			strokeWidth="1.8"
			strokeLinecap="round"
			strokeLinejoin="round"
			aria-hidden="true"
		>
			<rect x="3.5" y="5" width="17" height="15.5" rx="2" />
			<path d="M3.5 10h17M8 3v4M16 3v4" />
		</svg>
	);
}

/**
 * The Google Calendars of the activities a child was enrolled in: one full-width button per
 * calendar, large enough to tap, so parents can subscribe to the schedule.
 */
export function CalendarLinks({ links }: Readonly<CalendarLinksProps>) {
	if (links.length === 0) return null;
	return (
		<div className="space-y-3 border border-primary/30 bg-surface p-6">
			<h3 className="text-sm font-semibold text-on-surface">
				{t("enrollment.stepUploads.calendarTitle")}
			</h3>
			<p className="text-xs text-text-muted">{t("enrollment.stepUploads.calendarDescription")}</p>
			<div className="space-y-2">
				{links.map((link) => (
					<a
						key={`${link.sport}-${link.level}`}
						href={link.link}
						target="_blank"
						rel="noopener noreferrer"
						className="flex min-h-11 w-full items-center justify-center gap-2 bg-primary px-4 py-2 text-sm font-semibold text-white transition hover:opacity-90 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary"
					>
						<CalendarIcon />
						<span>
							{t("enrollment.stepUploads.calendarJoinBtn")}: {link.sport} — {link.level}
						</span>
					</a>
				))}
			</div>
		</div>
	);
}
