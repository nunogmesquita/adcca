import type { OpponentClub } from "@/api/opponentClubs";
import { ClubCrest } from "./ClubCrest";

interface ClubGridProps {
	readonly clubs: readonly OpponentClub[];
	readonly onSelect: (club: OpponentClub) => void;
	/** Shown in place of the grid when no club matches. */
	readonly emptyMessage: string;
}

/**
 * Clubs as their crests, whole in a square, with the name underneath; choosing one opens it. The
 * clubs' answer to the people photo grid: three to a row on phones, then as many as fit.
 */
export function ClubGrid({ clubs, onSelect, emptyMessage }: ClubGridProps) {
	if (clubs.length === 0) {
		return <p className="py-10 text-center text-sm text-text-light">{emptyMessage}</p>;
	}
	return (
		<ul className="grid grid-cols-3 gap-1 sm:grid-cols-[repeat(auto-fill,minmax(8.5rem,1fr))] sm:gap-2">
			{clubs.map((club) => (
				<li key={club.id} className="min-w-0">
					<button
						type="button"
						onClick={() => onSelect(club)}
						className="flex w-full cursor-pointer flex-col items-center gap-2 rounded-xl px-1 py-3 transition hover:bg-surface-container focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary"
					>
						<ClubCrest
							name={club.name}
							initials={club.initials}
							crestUrl={club.crestUrl}
							size="xl"
						/>
						<span className="line-clamp-2 text-center text-sm font-medium leading-snug text-on-surface">
							{club.name}
						</span>
					</button>
				</li>
			))}
		</ul>
	);
}
