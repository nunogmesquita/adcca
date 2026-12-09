import type { CSSProperties } from "react";

const PX_PER_MINUTE = 24;
const TICK_MINUTES = 5;
const HEADER_PX = 32;

export interface TimelineBlock {
	readonly title: string;
	readonly text?: string | null;
	readonly minutes: number;
	/** Shared with the other track: where both tracks have one at the same minute, it is drawn once across them. */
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

interface Placed {
	readonly track: number;
	readonly index: number;
	readonly block: TimelineBlock;
	readonly start: number;
	readonly end: number;
	/** Drawn across every track: a shared block that starts at the same minute on each. */
	readonly wide: boolean;
}

/** Each block with the minute it starts and ends; shared blocks that line up become one. */
export function placeBlocks(tracks: readonly TimelineTrack[]): Placed[] {
	const placed = tracks.flatMap((track, t) => {
		let start = 0;
		return track.blocks.map((block, index) => {
			const item = { track: t, index, block, start, end: start + block.minutes, wide: false };
			start = item.end;
			return item;
		});
	});
	if (tracks.length !== 2) return placed;
	const result: Placed[] = [];
	for (const item of placed) {
		if (!item.block.highlighted) {
			result.push(item);
			continue;
		}
		const twin = placed.find(
			(other) =>
				other.track !== item.track && other.block.highlighted && other.start === item.start,
		);
		if (!twin) result.push(item);
		// The first track's block stands for both; the second's is not drawn again.
		else if (item.track === 0) {
			const other = twin.block.text ?? "";
			const text =
				!other || other === item.block.text
					? item.block.text
					: `${item.block.text ?? ""}\n${tracks[twin.track]?.title}: ${other}`;
			const minutes = Math.max(item.block.minutes, twin.block.minutes);
			result.push({
				...item,
				block: { ...item.block, text, minutes },
				end: item.start + minutes,
				wide: true,
			});
		}
	}
	return result;
}

/**
 * Parallel timed tracks over one minutes axis, each block as tall as it is long; a block both tracks
 * share is one block across them. On a phone the tracks stack and the blocks take the height of
 * their text.
 */
export function TrackTimeline({ label, tracks, onSelect }: TrackTimelineProps) {
	const placed = placeBlocks(tracks);
	const longest = Math.max(0, ...placed.map((p) => p.end));
	const ticks = Array.from(
		{ length: Math.floor(longest / TICK_MINUTES) + 1 },
		(_, i) => i * TICK_MINUTES,
	);
	if (longest % TICK_MINUTES !== 0) ticks.push(longest);
	const select = (p: Placed) => onSelect && (() => onSelect(tracks[p.track]?.key ?? "", p.index));

	return (
		<section aria-label={label}>
			{/* Phone: each track on its own, block after block. */}
			<div className="space-y-4 md:hidden">
				{tracks.map((track) => (
					<div key={track.key}>
						<h3 className="flex h-8 items-center text-base font-bold text-on-surface">
							{track.title}
						</h3>
						<ol className="flex flex-col">
							{track.blocks.map((block, index) => (
								// biome-ignore lint/suspicious/noArrayIndexKey: blocks are edited by their position
								<li key={index}>
									<Block block={block} onSelect={onSelect && (() => onSelect(track.key, index))} />
								</li>
							))}
						</ol>
					</div>
				))}
			</div>
			{/* Larger screens: the minutes down the side, a column per track, an extra row for the last mark. */}
			<div
				className="hidden gap-x-3 md:grid"
				style={{
					gridTemplateColumns: `44px repeat(${tracks.length}, minmax(0, 1fr))`,
					gridTemplateRows: `${HEADER_PX}px repeat(${longest}, ${PX_PER_MINUTE}px) 1.25rem`,
				}}
			>
				{tracks.map((track, t) => (
					<h3
						key={track.key}
						style={{ gridColumn: t + 2, gridRow: 1 }}
						className="flex items-center text-base font-bold text-on-surface"
					>
						{track.title}
					</h3>
				))}
				{ticks.map((minute) => (
					<span
						key={minute}
						aria-hidden="true"
						style={{ gridColumn: 1, gridRow: minute + 2 }}
						className="-translate-y-1/2 self-start text-[13px] tabular-nums text-text-light"
					>
						{minute}
					</span>
				))}
				{placed.map((p) => (
					<div
						key={`${p.track}-${p.index}`}
						style={
							{
								gridColumn: p.wide ? `2 / ${tracks.length + 2}` : p.track + 2,
								gridRow: `${p.start + 2} / ${p.end + 2}`,
							} as CSSProperties
						}
						className="min-h-0"
					>
						<Block block={p.block} onSelect={select(p)} />
					</div>
				))}
			</div>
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
					className={`block whitespace-pre-line text-[13px] ${block.highlighted ? "text-on-navy-fill/85" : "text-text-light"}`}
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
