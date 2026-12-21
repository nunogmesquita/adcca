import { CourtLines } from "@/components/ui/CourtLines";
import { t } from "@/i18n";
import { shortName } from "@/utils/shortName";
import { GOALKEEPER_SPOT, SHAPES, shapeOf } from "../courtSlots";
import { formatClock } from "../liveGame";
import type { LivePlayer } from "../livePlayers";
import type { DragSpot } from "../useCourtDrag";
import { PlayerFace } from "./PlayerFace";

type DragHandle = (spot: DragSpot, label: string) => Record<string, unknown>;

interface CourtBoardProps {
	/** In the order of their places: a substitute takes the place of who came off. */
	readonly onCourt: readonly LivePlayer[];
	readonly goalkeeperId: string | null;
	readonly stints: Readonly<Record<string, number>>;
	/** Each player's seconds in the game so far, both halves and the stint they are on. */
	readonly played: Readonly<Record<string, number>>;
	readonly tactic: string | null;
	/** Seconds left of each sanction this team is serving: an empty place per sanction. */
	readonly sanctions: readonly number[];
	/** Someone on the bench is picked to come on: every player can be tapped. */
	readonly picking: boolean;
	/** Players picked to come off, marked until the change is made. */
	readonly leaving?: readonly string[];
	readonly enabled: boolean;
	readonly onTapPlayer: (playerId: string) => void;
	/** The place left by a sanction that has ended can be filled. */
	readonly onTapEmpty: () => void;
	/** Makes a player draggable and a drop target, from [useCourtDrag]. */
	readonly dragHandle?: DragHandle;
}

/** The five on court, each with their minutes in the game and their time on, and an empty place for a sanction. */
export function CourtBoard({
	onCourt,
	goalkeeperId,
	stints,
	played,
	tactic,
	sanctions,
	picking,
	leaving = [],
	enabled,
	onTapPlayer,
	onTapEmpty,
	dragHandle,
}: CourtBoardProps) {
	const outfield = onCourt.filter((p) => p.id !== goalkeeperId);
	const keeper = onCourt.find((p) => p.id === goalkeeperId);
	const shape = SHAPES[shapeOf(tactic)];

	// On a phone the court stands upright, our goal at the bottom. A card is kept whole inside the
	// court: its centre stays half a card (19% wide here, 30% on a phone) from either side line.
	const within = (value: number, half: number) => Math.min(100 - half, Math.max(half, value));
	const place = (x: number, y: number) => ({
		"--x": `${within(x, 10)}%`,
		"--y": `${y}%`,
		"--px": `${within(y, 15.5)}%`,
		"--py": `${100 - x}%`,
	});
	const positioned =
		"absolute left-[var(--px)] top-[var(--py)] w-[30%] -translate-x-1/2 -translate-y-1/2 md:left-[var(--x)] md:top-[var(--y)] md:w-[19%]";

	const player = (p: LivePlayer, x: number, y: number) => {
		const off = leaving.includes(p.id);
		return (
			<button
				key={p.id}
				type="button"
				disabled={!enabled}
				aria-pressed={off}
				onClick={() => onTapPlayer(p.id)}
				style={place(x, y) as React.CSSProperties}
				{...dragHandle?.(
					{ kind: "court", id: p.id },
					p.jerseyNumber == null ? shortName(p.name) : `${p.jerseyNumber} · ${shortName(p.name)}`,
				)}
				className={`${positioned} flex min-h-16 cursor-pointer md:min-h-20 touch-manipulation select-none flex-col items-center justify-center rounded-lg border-2 bg-surface px-1 py-1 text-center text-on-surface md:py-1.5 [-webkit-touch-callout:none] disabled:cursor-default ${
					off
						? "border-primary ring-2 ring-primary"
						: picking
							? "border-secondary"
							: "border-transparent"
				}`}
			>
				<span className="flex items-center gap-1 md:gap-1.5">
					{/* Smaller on a phone, where the upright court leaves the cards less room. */}
					<PlayerFace player={p} size="xxs" className="md:h-9 md:w-9 md:text-xs" />
					<b className="text-xl font-extrabold leading-none tabular-nums">{p.jerseyNumber ?? ""}</b>
				</span>
				<span className="max-w-full truncate text-sm font-semibold leading-tight">
					{shortName(p.name)}
					{p.id === goalkeeperId ? `, ${t("coach.live.gk")}` : ""}
				</span>
				{off ? (
					<small className="text-xs text-text-light">{t("coach.live.leaving")}</small>
				) : (
					<>
						<small className="text-[11px] font-semibold leading-tight tabular-nums md:text-xs">
							{t("coach.live.totalFor", { time: formatClock(played[p.id] ?? 0) })}
						</small>
						<small className="text-[11px] leading-tight tabular-nums text-text-light">
							{t("coach.live.onCourtFor", { time: formatClock(stints[p.id] ?? 0) })}
						</small>
					</>
				)}
			</button>
		);
	};

	const empties = sanctions.map((secondsLeft, index) => {
		const slot = outfield.length + index;
		const [x, y] = shape[slot] ?? shape[0] ?? [50, 50];
		return (
			<button
				// Sanctions have no identity of their own.
				// biome-ignore lint/suspicious/noArrayIndexKey: see above
				key={index}
				type="button"
				disabled={!enabled || !picking || secondsLeft > 0}
				onClick={onTapEmpty}
				style={place(x, y) as React.CSSProperties}
				{...(secondsLeft > 0 ? {} : dragHandle?.({ kind: "empty", id: String(index) }, ""))}
				className={`${positioned} flex min-h-20 flex-col items-center justify-center rounded-lg border-2 border-dashed border-white/70 px-1 text-center text-sm font-semibold text-white`}
			>
				{t("coach.live.sanctionSlot")}
				<b className="text-lg tabular-nums">{formatClock(secondsLeft)}</b>
			</button>
		);
	});

	return (
		<section
			aria-label={t("coach.live.onCourt")}
			className="relative aspect-[3/4] w-full overflow-hidden rounded-lg bg-navy md:aspect-[2/1]"
		>
			<CourtLines
				vertical
				marks
				stretch
				className="absolute inset-0 h-full w-full text-white/40 md:hidden"
			/>
			<CourtLines
				marks
				stretch
				className="absolute inset-0 hidden h-full w-full text-white/40 md:block"
			/>
			{keeper && player(keeper, GOALKEEPER_SPOT[0], GOALKEEPER_SPOT[1])}
			{outfield.map((p, index) => {
				const [x, y] = shape[index] ?? [50, 50];
				return player(p, x, y);
			})}
			{empties}
		</section>
	);
}
