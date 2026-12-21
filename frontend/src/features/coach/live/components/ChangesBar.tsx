import { Button } from "@/components/ui/Button";
import { t } from "@/i18n";
import { type LivePlayer, playersById } from "../livePlayers";
import { PlayerFace } from "./PlayerFace";

interface ChangesBarProps {
	readonly players: readonly LivePlayer[];
	readonly comingOn: readonly string[];
	readonly goingOff: readonly string[];
	readonly onConfirm: () => void;
	readonly onCancel: () => void;
}

const names = (players: readonly LivePlayer[], ids: readonly string[]) =>
	playersById(players, ids)
		.map((p) => {
			// Two players can share a first name; the shirt tells them apart.
			const first = p.name.split(" ")[0];
			return p.jerseyNumber === null ? first : `${p.jerseyNumber} ${first}`;
		})
		.join(", ");

const Faces = ({ players }: { readonly players: readonly LivePlayer[] }) => (
	<span className="flex shrink-0 -space-x-1.5">
		{players.map((p) => (
			<PlayerFace key={p.id} player={p} size="xxs" className="ring-2 ring-navy-panel" />
		))}
	</span>
);

/** The changes being picked: who comes on, who goes off, and the button that makes them all at once. */
export function ChangesBar({ players, comingOn, goingOff, onConfirm, onCancel }: ChangesBarProps) {
	const ready = comingOn.length > 0 && comingOn.length === goingOff.length;
	return (
		<div
			role="status"
			className="flex flex-wrap items-center gap-x-3 gap-y-2 bg-navy-panel px-3 py-2 text-sm text-white"
		>
			<p className="min-w-0 flex-1">
				{comingOn.length > 0 && (
					<span className="flex items-center gap-1.5">
						<Faces players={playersById(players, comingOn)} />
						{t("coach.live.changesOn", { names: names(players, comingOn) })}
					</span>
				)}
				{goingOff.length > 0 && (
					<span className="flex items-center gap-1.5">
						<Faces players={playersById(players, goingOff)} />
						{t("coach.live.changesOff", { names: names(players, goingOff) })}
					</span>
				)}
				{!ready && (
					<span className="block text-white/80">
						{comingOn.length > goingOff.length
							? t("coach.live.changesTapOff")
							: t("coach.live.changesTapOn")}
					</span>
				)}
			</p>
			<div className="flex gap-2">
				<Button variant="outline" onClick={onCancel} className="bg-surface">
					{t("coach.live.cancel")}
				</Button>
				<Button onClick={onConfirm} disabled={!ready}>
					{t("coach.live.changesConfirm")}
				</Button>
			</div>
		</div>
	);
}
