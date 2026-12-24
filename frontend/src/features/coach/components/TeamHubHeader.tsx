import type { ReactNode } from "react";
import { Link } from "react-router";
import { Icon } from "@/components/ui";
import { Avatar } from "@/components/ui/Avatar";
import { t } from "@/i18n";
import { initials } from "@/utils/initials";
import { SportSurface } from "./SportSurface";

const MAX_AVATARS = 5;

/** A person shown in the header; without a photo their initials stand in. */
export interface HeaderPerson {
	readonly id: string;
	readonly name: string;
	readonly photoUrl?: string | null;
}

interface TeamHubHeaderProps {
	readonly name: string;
	/** Its surface is drawn on the band. */
	readonly sport: string;
	/** Sport and level, e.g. "Futsal · Iniciados". */
	readonly subtitle: ReactNode;
	readonly staff: readonly HeaderPerson[];
	/** One slim row with the name, so the page under it starts higher up on a phone. */
	readonly compact?: boolean;
}

// Behind the name on a phone, faded towards it; beside everything else from tablet width on.
const SURFACE =
	"pointer-events-none absolute right-2.5 top-1/2 -z-10 w-[150px] -translate-y-1/2 text-white/40 max-sm:mask-[linear-gradient(90deg,transparent,#000_70%)] sm:right-7 sm:w-56 sm:text-white/60";

/**
 * The top of a team's pages: a navy band with the sport's surface, the team name in the display
 * face and the people who work with it. It is the one bold element of the coach panel; the tabs
 * and pages under it stay quiet.
 */
export function TeamHubHeader({
	name,
	sport,
	subtitle,
	staff,
	compact = false,
}: TeamHubHeaderProps) {
	if (compact) {
		return (
			<header className="relative isolate flex min-h-22 items-center gap-1 overflow-hidden rounded-xl border border-white/10 bg-navy py-2 pl-1 pr-4 text-white sm:min-h-33 sm:pr-68">
				<SportSurface sport={sport} className={SURFACE} />
				<Link
					to="/treinador/equipas"
					aria-label={t("coach.team.backToTeams")}
					className="flex h-11 w-11 shrink-0 items-center justify-center text-white/80 transition hover:text-white focus-visible:outline-2 focus-visible:outline-white"
				>
					<Icon name="arrow_back" size={22} />
				</Link>
				<div className="min-w-0">
					<h1 className="font-display text-[1.75rem] uppercase leading-none tracking-wide sm:text-4xl">
						{name}
					</h1>
					<p className="mt-1 text-sm text-white/80">{subtitle}</p>
				</div>
			</header>
		);
	}

	const shown = staff.slice(0, MAX_AVATARS);
	const more = staff.length - shown.length;

	return (
		<header className="relative isolate overflow-hidden rounded-xl border border-white/10 bg-navy text-white">
			<SportSurface sport={sport} className={SURFACE} />
			<div className="flex flex-col gap-5 px-5 py-5 sm:py-7 sm:pl-8 sm:pr-68">
				<Link
					to="/treinador/equipas"
					className="inline-flex min-h-11 w-fit items-center gap-1 text-sm text-white/80 transition hover:text-white focus-visible:outline-2 focus-visible:outline-white"
				>
					<Icon name="arrow_back" size={18} />
					{t("coach.team.backToTeams")}
				</Link>
				<div className="flex flex-wrap items-end justify-between gap-x-8 gap-y-4">
					<div className="min-w-0">
						<h1 className="font-display text-4xl uppercase leading-none tracking-wide sm:text-5xl">
							{name}
						</h1>
						<p className="mt-2 flex flex-wrap items-center gap-x-1.5 text-sm text-white/80">
							{subtitle}
						</p>
					</div>
					{staff.length > 0 && (
						<ul
							className="flex items-center -space-x-2"
							aria-label={t("coach.team.staffAria", { count: String(staff.length) })}
						>
							{shown.map((member) => (
								<li key={member.id} title={member.name}>
									<Avatar
										initial={initials(member.name)}
										photoUrl={member.photoUrl}
										alt={member.name}
										size="xs"
										className="border-2 border-navy"
									/>
								</li>
							))}
							{more > 0 && (
								<li className="flex h-9 w-9 items-center justify-center rounded-full border-2 border-navy bg-white/15 text-xs font-medium">
									+{more}
								</li>
							)}
						</ul>
					)}
				</div>
			</div>
		</header>
	);
}
