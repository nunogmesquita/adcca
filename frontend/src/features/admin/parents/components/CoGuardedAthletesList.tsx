import type { CoGuardedAthlete } from "@/api/parents";
import { Avatar, EntityLink } from "@/components/ui";
import { t } from "@/i18n";
import { initials } from "@/utils/initials";

interface CoGuardedAthletesListProps {
	athletes: CoGuardedAthlete[];
	/** The athlete's page. */
	athleteHref: (athleteId: string) => string;
	/** The main guardian's page. */
	parentHref: (parentId: string) => string;
}

/**
 * The athletes a guardian co-guards, under their own children: no fees here, as the main guardian
 * named on each row is the one billed.
 */
export function CoGuardedAthletesList({
	athletes,
	athleteHref,
	parentHref,
}: Readonly<CoGuardedAthletesListProps>) {
	if (athletes.length === 0) return null;
	return (
		<div className="mt-4">
			<h3 className="mb-2 text-xs font-medium text-text-light">
				{t("admin.parents.coGuardedAthletes")}
			</h3>
			<ul className="space-y-2">
				{athletes.map((a) => (
					<li
						key={a.id}
						className="flex flex-wrap items-center justify-between gap-x-3 gap-y-1 rounded-lg border border-border bg-surface px-4 py-3"
					>
						<div className="flex min-w-0 items-center gap-3">
							<Avatar initial={initials(a.name)} photoUrl={a.photoUrl} alt="" size="sm" />
							<EntityLink
								to={athleteHref(a.id)}
								className="min-w-0 text-sm font-medium text-primary"
							>
								{a.name}
							</EntityLink>
						</div>
						<div className="flex min-w-0 flex-wrap items-center gap-x-3 gap-y-1 text-xs text-text-light">
							<span>{a.activeSports.join(", ") || "—"}</span>
							<span>
								{t("admin.parents.coGuardedMain")}{" "}
								<EntityLink to={parentHref(a.mainGuardianId)} className="text-primary">
									{a.mainGuardianName}
								</EntityLink>
							</span>
						</div>
					</li>
				))}
			</ul>
		</div>
	);
}
