import { Avatar } from "@/components/ui/Avatar";
import { initials } from "@/utils/initials";
import { shortName } from "@/utils/shortName";

/** What a table needs to know of a player to name them. */
export interface PlayerFace {
	readonly name: string;
	readonly jerseyNumber: number | null;
	readonly photoUrl?: string | null;
}

/** A player in a table: photo or initials, shirt number and short name; `unknown` says who else it is. */
export function PlayerName({
	player,
	unknown,
}: Readonly<{ player: PlayerFace | undefined; unknown: string }>) {
	if (!player) return unknown;
	return (
		<span className="flex items-center gap-2.5 whitespace-nowrap">
			<span aria-hidden="true">
				<Avatar initial={initials(player.name)} photoUrl={player.photoUrl} alt="" size="xs" />
			</span>
			<span>{`${player.jerseyNumber ?? ""} ${shortName(player.name)}`.trim()}</span>
		</span>
	);
}

export function playerFaces<
	A extends {
		athleteId: string;
		name: string;
		jerseyNumber: number | null;
		photoUrl: string | null;
	},
>(squad: readonly A[]): Map<string, PlayerFace> {
	return new Map(
		squad.map((a) => [
			a.athleteId,
			{ name: a.name, jerseyNumber: a.jerseyNumber, photoUrl: a.photoUrl },
		]),
	);
}
