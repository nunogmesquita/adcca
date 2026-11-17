const PX_PER_MINUTE = 24;
const TICK_MINUTES = 5;

export interface TimelineBlock {
	readonly title: string;
	readonly text?: string | null;
	readonly minutes: number;
	/** Shared with the other track, so it stands out on both. */
	readonly highlighted?: boolean;
}

export interface TimelineTrack {
	readonly key: string;
	readonly title: string;
	readonly blocks: readonly TimelineBlock[];
}

interface TrackTimelineProps {
	/** Names the timeline for screen readers. */
	readonly label: string;
	readonly tracks: readonly TimelineTrack[];
	/** Left out, the blocks are not buttons. */
	readonly onSelect?: (track: string, index: number) => void;
}

/**
 * Parallel timed tracks over one minutes axis, each block as tall as it is long. On a phone the
 * tracks stack and the blocks take the height of their text.
 */
export function TrackTimeline({ label, tracks, onSelect }: TrackTimelineProps) {
	const longest = Math.max(
		0,
		...tracks.map((track) => track.blocks.reduce((sum, block) => sum + block.minutes, 0)),
	);
	const ticks = Array.from(
		{ length: Math.floor(longest / TICK_MINUTES) + 1 },
		(_, i) => i * TICK_MINUTES,
	);
	const height = longest * PX_PER_MINUTE;

	return (
		<section aria-label={label} className="grid grid-cols-1 gap-x-3 md:grid-cols-[44px_1fr_1fr]">
			<div
				className="relative hidden md:block"
				aria-hidden="true"
				style={{ height, marginTop: 32 }}
			>
				{ticks.map((minute) => (
					<span
						key={minute}
						className="absolute left-0 text-[13px] tabular-nums text-text-light"
						style={{ top: minute * PX_PER_MINUTE }}
					>
						{minute}
					</span>
				))}
			</div>
			{tracks.map((track) => (
				<div key={track.key} className="min-w-0">
					<h3 className="flex h-8 items-center text-base font-bold text-on-surface">
						{track.title}
					</h3>
					<ol className="flex flex-col">
						{track.blocks.map((block, index) => (
							<li
								// Blocks have no identity of their own: a position is what they are edited by.
								// biome-ignore lint/suspicious/noArrayIndexKey: see above
								key={index}
								className="md:[height:var(--block)]"
								style={{ "--block": `${block.minutes * PX_PER_MINUTE}px` } as React.CSSProperties}
							>
								<Block block={block} onSelect={onSelect && (() => onSelect(track.key, index))} />
							</li>
						))}
					</ol>
				</div>
			))}
		</section>
	);
}

function Block({
	block,
	onSelect,
}: {
	readonly block: TimelineBlock;
	readonly onSelect?: () => void;
}) {
	const tone = block.highlighted
		? "border-navy-fill bg-navy-fill text-on-navy-fill"
		: "border-border bg-surface text-on-surface";
	const body = (
		<>
			<b className="block text-sm font-bold">
				{block.title}, {block.minutes} min
			</b>
			{block.text && (
				<span
					className={`block text-[13px] ${block.highlighted ? "text-on-navy-fill/85" : "text-text-light"}`}
				>
					{block.text}
				</span>
			)}
		</>
	);
	const className = `flex size-full flex-col justify-start overflow-hidden border px-2.5 py-1.5 text-left leading-tight ${tone}`;
	return onSelect ? (
		<button type="button" onClick={onSelect} className={`${className} cursor-pointer`}>
			{body}
		</button>
	) : (
		<div className={className}>{body}</div>
	);
}
