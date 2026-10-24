import type { ParentAthlete } from "@/api/parents";
import { ArchivedBadge } from "@/components/ui";
import { t } from "@/i18n";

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
						<button
							type="button"
							onClick={() => onOpen(a.id)}
							className="cursor-pointer text-sm text-text-light hover:underline"
						>
							{a.name}
						</button>
						<ArchivedBadge />
					</li>
				))}
			</ul>
		</details>
	);
}
