import { Avatar, type AvatarSize } from "@/components/ui/Avatar";
import type { LivePlayer } from "../livePlayers";

/** A player's photo beside their name, or their initial when there is none (or no connection). */
export function PlayerFace({
	player,
	size = "xs",
	className,
}: {
	readonly player: LivePlayer;
	readonly size?: AvatarSize;
	readonly className?: string;
}) {
	// The name is always written next to it, so neither the photo nor the initial is read out.
	return (
		<span aria-hidden="true" className="inline-flex shrink-0">
			<Avatar
				initial={player.name.charAt(0)}
				photoUrl={player.photoUrl}
				alt=""
				size={size}
				className={className}
			/>
		</span>
	);
}
