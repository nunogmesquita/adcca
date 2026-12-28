import { Button } from "@/components/ui/Button";
import { Dialog, DialogFooter } from "@/components/ui/Dialog";
import { t } from "@/i18n";
import { type LivePlayer, playerLabel } from "../livePlayers";
import { PlayerFace } from "./PlayerFace";

const TILE =
	"flex min-h-14 w-full cursor-pointer items-center justify-center border border-border bg-surface px-3 text-base font-medium text-on-surface transition hover:bg-surface-dim active:scale-[0.98]";

interface OutcomeSheetProps {
	readonly title: string;
	readonly options: readonly { value: string; label: string }[];
	readonly onPick: (value: string) => void;
	readonly onCancel: () => void;
	readonly hint?: string;
	/** Lets the coach carry on without an answer, with this label. */
	readonly skipLabel?: string;
	readonly onSkip?: () => void;
}

/** Big buttons for the outcome of an event: the kind of goal, where a shot went. */
export function OutcomeSheet({
	title,
	options,
	onPick,
	onCancel,
	hint,
	skipLabel,
	onSkip,
}: OutcomeSheetProps) {
	return (
		<Dialog open onClose={onCancel} title={title} maxWidth="max-w-md">
			{hint && <p className="mb-3 text-xs text-text-light">{hint}</p>}
			<div className="grid grid-cols-2 gap-2">
				{options.map((o) => (
					<button key={o.value} type="button" onClick={() => onPick(o.value)} className={TILE}>
						{o.label}
					</button>
				))}
			</div>
			<DialogFooter>
				{onSkip && (
					<Button variant="outline" onClick={onSkip} className="mr-auto">
						{skipLabel}
					</Button>
				)}
				<Button variant="outline" onClick={onCancel}>
					{t("coach.live.cancel")}
				</Button>
			</DialogFooter>
		</Dialog>
	);
}

interface PlayerPickerProps {
	readonly title: string;
	readonly players: readonly LivePlayer[];
	readonly onPick: (playerId: string) => void;
	readonly onCancel: () => void;
	/** Lets the coach carry on without naming anyone, with this label. */
	readonly skipLabel?: string;
	readonly onSkip?: () => void;
	/** Answers that are not a player, as tiles after them, e.g. an own goal. */
	readonly extras?: readonly { label: string; onPick: () => void }[];
}

/** One tap to name the player an event is about, or who comes back on. */
export function PlayerPickerSheet({
	title,
	players,
	onPick,
	onCancel,
	skipLabel,
	onSkip,
	extras = [],
}: PlayerPickerProps) {
	return (
		<Dialog open onClose={onCancel} title={title} maxWidth="max-w-md">
			<div className="grid grid-cols-2 gap-2">
				{players.map((p) => (
					<button
						key={p.id}
						type="button"
						onClick={() => onPick(p.id)}
						className={`${TILE} justify-start gap-2`}
					>
						<PlayerFace player={p} />
						<span className="min-w-0 truncate">{playerLabel(p)}</span>
					</button>
				))}
				{extras.map((extra) => (
					<button
						key={extra.label}
						type="button"
						onClick={extra.onPick}
						className={`${TILE} border-dashed`}
					>
						{extra.label}
					</button>
				))}
			</div>
			<DialogFooter>
				{onSkip && (
					<Button variant="outline" onClick={onSkip} className="mr-auto">
						{skipLabel}
					</Button>
				)}
				<Button variant="outline" onClick={onCancel}>
					{t("coach.live.cancel")}
				</Button>
			</DialogFooter>
		</Dialog>
	);
}
