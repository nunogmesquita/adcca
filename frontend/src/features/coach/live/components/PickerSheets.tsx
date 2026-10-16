import { useState } from "react";
import { Button } from "@/components/ui/Button";
import { Dialog, DialogFooter } from "@/components/ui/Dialog";
import { t } from "@/i18n";
import { type LivePlayer, playerLabel } from "../livePlayers";

const TILE =
	"flex min-h-14 w-full cursor-pointer items-center justify-center rounded-lg border border-border bg-surface px-3 text-base font-medium text-on-surface transition hover:bg-surface-dim active:scale-[0.98]";

interface OutcomeSheetProps {
	readonly title: string;
	readonly options: readonly { value: string; label: string }[];
	readonly onPick: (value: string) => void;
	readonly onCancel: () => void;
	readonly hint?: string;
}

/** Big buttons for the outcome of an event: the kind of goal, where a shot went. */
export function OutcomeSheet({ title, options, onPick, onCancel, hint }: OutcomeSheetProps) {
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
}

/** One tap to name the player an event is about, or who comes back on. */
export function PlayerPickerSheet({
	title,
	players,
	onPick,
	onCancel,
	skipLabel,
	onSkip,
}: PlayerPickerProps) {
	return (
		<Dialog open onClose={onCancel} title={title} maxWidth="max-w-md">
			<div className="grid grid-cols-2 gap-2">
				{players.map((p) => (
					<button key={p.id} type="button" onClick={() => onPick(p.id)} className={TILE}>
						{playerLabel(p)}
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

interface SubstitutionSheetProps {
	readonly onCourt: readonly LivePlayer[];
	readonly bench: readonly LivePlayer[];
	readonly onConfirm: (swaps: { outId: string; inId: string }[]) => void;
	readonly onCancel: () => void;
}

/** One or several substitutions in one go: tick who leaves, tick who enters, confirm. */
export function SubstitutionSheet({ onCourt, bench, onConfirm, onCancel }: SubstitutionSheetProps) {
	const [out, setOut] = useState<string[]>([]);
	const [inn, setInn] = useState<string[]>([]);
	const toggle = (list: string[], set: (v: string[]) => void, id: string) =>
		set(list.includes(id) ? list.filter((x) => x !== id) : [...list, id]);
	const ready = out.length > 0 && out.length === inn.length;

	const list = (
		players: readonly LivePlayer[],
		chosen: string[],
		set: (v: string[]) => void,
		title: string,
	) => (
		<section aria-label={title}>
			<h3 className="mb-2 text-sm font-semibold text-text-light">{title}</h3>
			<div className="grid grid-cols-2 gap-2">
				{players.map((p) => (
					<button
						key={p.id}
						type="button"
						aria-pressed={chosen.includes(p.id)}
						onClick={() => toggle(chosen, set, p.id)}
						className={`${TILE} ${chosen.includes(p.id) ? "border-primary bg-primary/10 text-primary" : ""}`}
					>
						{playerLabel(p)}
					</button>
				))}
			</div>
		</section>
	);

	return (
		<Dialog open onClose={onCancel} title={t("coach.live.substitution")} maxWidth="max-w-lg">
			<p className="mb-3 text-xs text-text-light">{t("coach.live.substitutionHint")}</p>
			<div className="space-y-4">
				{list(onCourt, out, setOut, t("coach.live.whoLeaves"))}
				{bench.length === 0 ? (
					<p className="text-sm text-text-light">{t("coach.live.noBench")}</p>
				) : (
					list(bench, inn, setInn, t("coach.live.whoEnters"))
				)}
			</div>
			<DialogFooter>
				<Button variant="outline" onClick={onCancel}>
					{t("coach.live.cancel")}
				</Button>
				<Button
					disabled={!ready}
					onClick={() => onConfirm(out.map((outId, i) => ({ outId, inId: inn[i] as string })))}
				>
					{t("coach.live.confirmSubstitution")}
				</Button>
			</DialogFooter>
		</Dialog>
	);
}
