import { Link } from "react-router";
import { Avatar } from "@/components/ui/Avatar";
import { CourtLines } from "@/components/ui/CourtLines";
import { t } from "@/i18n";
import { initials } from "@/utils/initials";

const MAX_AVATARS = 5;

/** A person shown in the header; without a photo their initials stand in. */
export interface HeaderPerson {
	readonly id: string;
	readonly name: string;
	readonly photoUrl?: string | null;
}

interface TeamHubHeaderProps {
	readonly name: string;
	/** Sport and level, e.g. "Futsal · Iniciados". */
	readonly subtitle: string;
	readonly staff: readonly HeaderPerson[];
}

/**
 * The top of a team's pages: a navy band with the court markings, the team name in the display
 * face and the people who work with it. It is the one bold element of the coach panel; the tabs
 * and pages under it stay quiet.
 */
export function TeamHubHeader({ name, subtitle, staff }: TeamHubHeaderProps) {
	const shown = staff.slice(0, MAX_AVATARS);
	const more = staff.length - shown.length;

	return (
		<header className="relative isolate overflow-hidden rounded-xl border border-white/10 bg-navy text-white">
			<CourtLines className="pointer-events-none absolute -right-10 top-1/2 -z-10 h-56 -translate-y-1/2 text-white/10 sm:h-72" />
			<div className="flex flex-col gap-5 px-5 py-5 sm:px-8 sm:py-7">
				<Link
					to="/treinador/equipas"
					className="inline-flex min-h-11 w-fit items-center gap-1 text-sm text-white/80 transition hover:text-white focus-visible:outline-2 focus-visible:outline-white"
				>
					<span className="material-symbols-outlined text-[18px]" aria-hidden="true">
						arrow_back
					</span>
					{t("coach.team.backToTeams")}
				</Link>
				<div className="flex flex-wrap items-end justify-between gap-x-8 gap-y-4">
					<div className="min-w-0">
						<h1 className="font-display text-4xl uppercase leading-none tracking-wide sm:text-5xl">
							{name}
						</h1>
						<p className="mt-2 text-sm text-white/80">{subtitle}</p>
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
										size="sm"
										className="h-9 w-9 border-2 border-navy text-xs"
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
