import { Avatar } from "./Avatar";

export interface PersonGridItem {
	readonly id: string;
	readonly name: string;
	readonly photoUrl?: string | null;
	/** One muted line under the name, e.g. the sport. */
	readonly subtitle?: string;
	/** Greys the photo out, e.g. for an archived person. */
	readonly dimmed?: boolean;
}

interface PersonGridProps {
	readonly people: readonly PersonGridItem[];
	readonly onSelect: (id: string) => void;
	/** Shown above the grid, e.g. "3 de 5 atletas". */
	readonly summary?: string;
	/** Shown in place of the grid when there is nobody to show. */
	readonly emptyMessage: string;
}

/** First letters of the first and last names: what stands in for a missing photo. */
function initialsOf(name: string): string {
	const parts = name.trim().split(/\s+/).filter(Boolean);
	const first = parts[0]?.charAt(0) ?? "";
	const last = parts.length > 1 ? (parts.at(-1)?.charAt(0) ?? "") : "";
	return (first + last).toUpperCase();
}

/**
 * People as round photos with the name underneath; choosing one opens that person. Three to a
 * row on phones, then as many as fit.
 */
export function PersonGrid({ people, onSelect, summary, emptyMessage }: PersonGridProps) {
	if (people.length === 0) {
		return <p className="py-10 text-center text-sm text-text-light">{emptyMessage}</p>;
	}
	return (
		<div>
			{summary && <p className="mb-2 text-sm text-text-light">{summary}</p>}
			<ul className="grid grid-cols-3 gap-1 sm:grid-cols-[repeat(auto-fill,minmax(8.5rem,1fr))] sm:gap-2">
				{people.map((person) => (
					<li key={person.id} className="min-w-0">
						<button
							type="button"
							onClick={() => onSelect(person.id)}
							className="flex w-full cursor-pointer flex-col items-center gap-2 rounded-xl px-1 py-3 transition hover:bg-surface-container focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary"
						>
							<Avatar
								initial={initialsOf(person.name)}
								photoUrl={person.photoUrl}
								alt=""
								size="xl"
								className={person.dimmed ? "opacity-50 grayscale" : ""}
							/>
							<span className="flex w-full min-w-0 flex-col items-center gap-0.5">
								<span
									className={`line-clamp-2 text-center text-sm font-medium leading-snug ${
										person.dimmed ? "text-text-light" : "text-on-surface"
									}`}
								>
									{person.name}
								</span>
								{person.subtitle && (
									<span className="w-full truncate text-center text-xs text-text-light">
										{person.subtitle}
									</span>
								)}
							</span>
						</button>
					</li>
				))}
			</ul>
		</div>
	);
}
