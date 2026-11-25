import type { ParentAthlete } from "@/api/parents";
import { ArchivedBadge, Avatar } from "@/components/ui";
import { Button } from "@/components/ui/Button";
import { t } from "@/i18n";
import { initials } from "@/utils/initials";

interface ArchivedAthletesListProps {
	athletes: ParentAthlete[];
	onOpen: (athleteId: string) => void;
}

/** A parent's archived athletes, folded away under the current ones: history, not the family now. */
export function ArchivedAthletesList({ athletes, onOpen }: Readonly<ArchivedAthletesListProps>) {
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
							<Button onClick={() => onOpen(a.id)} variant="linkMuted" size="md">
								{a.name}
							</Button>
						</div>
						<ArchivedBadge />
					</li>
				))}
			</ul>
		</details>
	);
}
