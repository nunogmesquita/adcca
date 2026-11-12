import { t } from "@/i18n";
import { shortName } from "@/utils/shortName";
import { formatClock } from "../liveGame";
import type { LivePlayer } from "../livePlayers";

/** Where the four outfield players stand, by the tactic's shape; the keeper is always at the back. */
const SHAPES: Readonly<Record<string, readonly (readonly [number, number])[]>> = {
	"3x1": [
		[34, 50],
		[50, 18],
		[50, 82],
		[74, 50],
	],
	"4x0": [
		[42, 20],
		[42, 80],
		[62, 36],
		[62, 64],
	],
};
const GOALKEEPER_SPOT = [11, 50] as const;

const shapeOf = (tactic: string | null) =>
	SHAPES[tactic?.endsWith("4x0") ? "4x0" : "3x1"] as (typeof SHAPES)[string];

interface CourtBoardProps {
	/** In their places: a substitute takes the place of who came off. */
	readonly onCourt: readonly LivePlayer[];
	readonly goalkeeperId: string | null;
	readonly stints: Readonly<Record<string, number>>;
	readonly tactic: string | null;
	/** Seconds left of each sanction this team is serving: an empty place per sanction. */
	readonly sanctions: readonly number[];
	/** Waiting for the player who goes off: every player can be tapped. */
	readonly picking: boolean;
	readonly enabled: boolean;
	readonly onTapPlayer: (playerId: string) => void;
	/** The place left by a sanction that has ended can be filled. */
	readonly onTapEmpty: () => void;
}

/** The five on court, each with their time on, and an empty place for a sanction. */
export function CourtBoard({
	onCourt,
	goalkeeperId,
	stints,
	tactic,
	sanctions,
	picking,
	enabled,
	onTapPlayer,
	onTapEmpty,
}: CourtBoardProps) {
	const outfield = onCourt.filter((p) => p.id !== goalkeeperId);
	const keeper = onCourt.find((p) => p.id === goalkeeperId);
	const shape = shapeOf(tactic);

	const place = (x: number, y: number) => ({
		"--x": `${x}%`,
		"--y": `${y}%`,
		"--px": `${y}%`,
		"--py": `${100 - x}%`,
	});
	const positioned =
		"absolute left-[var(--px)] top-[var(--py)] w-[30%] -translate-x-1/2 -translate-y-1/2 md:left-[var(--x)] md:top-[var(--y)] md:w-[19%]";

	const player = (p: LivePlayer, x: number, y: number) => (
		<button
			key={p.id}
			type="button"
			disabled={!enabled}
			onClick={() => onTapPlayer(p.id)}
			style={place(x, y) as React.CSSProperties}
			className={`${positioned} flex min-h-20 cursor-pointer flex-col items-center justify-center rounded-lg border-2 bg-surface px-1 py-1.5 text-center text-on-surface disabled:cursor-default ${
				picking ? "border-secondary" : "border-transparent"
			}`}
		>
			<b className="text-xl font-extrabold leading-none tabular-nums">{p.jerseyNumber ?? ""}</b>
			<span className="max-w-full truncate text-sm font-semibold">
				{shortName(p.name)}
				{p.id === goalkeeperId ? `, ${t("coach.live.gk")}` : ""}
			</span>
			<small className="text-xs tabular-nums text-text-light">
				{t("coach.live.onCourtFor", { time: formatClock(stints[p.id] ?? 0) })}
			</small>
		</button>
	);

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
			<span
				aria-hidden="true"
				className="absolute left-0 top-1/2 h-px w-full bg-white/40 md:left-1/2 md:top-0 md:h-full md:w-px"
			/>
			<span
				aria-hidden="true"
				className="absolute left-1/2 top-1/2 size-20 -translate-x-1/2 -translate-y-1/2 rounded-full border border-white/40"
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
