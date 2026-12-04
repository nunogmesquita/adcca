import type { ParentAthlete } from "@/api/parents";
import { ArchivedBadge, Avatar, EntityLink } from "@/components/ui";
import { t } from "@/i18n";
import { initials } from "@/utils/initials";

interface ArchivedAthletesListProps {
	athletes: ParentAthlete[];
	/** The athlete's page: a real link, so it also opens in a new tab. */
	hrefOf: (athleteId: string) => string;
}

/** A parent's archived athletes, folded away under the current ones: history, not the family now. */
export function ArchivedAthletesList({ athletes, hrefOf }: Readonly<ArchivedAthletesListProps>) {
	if (athletes.length === 0) return null;
	return (
		<details className="mt-3 rounded-lg border border-border">
			<summary className="cursor-pointer px-4 py-2 text-sm text-text-light">
				{t("admin.parents.archivedAthletes", { count: String(athletes.length) })}
			</summary>
			<ul className="divide-y divide-border">
				{athletes.map((a) => (
					<li key={a.id} className="flex items-center justify-between px-4 py-2">
						<div className="flex min-w-0 items-center gap-3">
							<Avatar initial={initials(a.name)} photoUrl={a.photoUrl} alt="" size="xs" />
							<EntityLink to={hrefOf(a.id)} className="text-sm text-text-light">
								{a.name}
							</EntityLink>
						</div>
						<ArchivedBadge gender={a.gender} />
					</li>
				))}
			</ul>
		</details>
	);
}
