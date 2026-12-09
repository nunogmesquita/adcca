import type { WarmupBlock, WarmupContent, WarmupTrack } from "@/api/coachWarmup";

export const TRACKS: readonly WarmupTrack[] = ["field", "goalkeeper"];

export const trackMinutes = (blocks: readonly WarmupBlock[]) =>
	blocks.reduce((sum, block) => sum + block.minutes, 0);

/** Minutes the warm-up should end before kick-off, the middle of what the spec asks for. */
const END_BEFORE_KICKOFF = 6;

/** When a warm-up has to start for a kick-off at [time], such as "10h28" for "11:00" and 26 min. */
export function warmupStart(time: string, content: WarmupContent): string {
	const [hours = 0, minutes = 0] = time.split(":").map(Number);
	const longest = Math.max(trackMinutes(content.field), trackMinutes(content.goalkeeper));
	const start = hours * 60 + minutes - longest - END_BEFORE_KICKOFF;
	return `${Math.floor(start / 60)}h${String(start % 60).padStart(2, "0")}`;
}

const startOf = (blocks: readonly WarmupBlock[], index: number) =>
	trackMinutes(blocks.slice(0, index));

/**
 * Saves a block. A shared block is one exercise done together, so the shared block the other track
 * has at the same minute takes the same title, text and length.
 */
export function setBlock(
	content: WarmupContent,
	track: WarmupTrack,
	index: number | null,
	block: WarmupBlock,
): WarmupContent {
	const blocks = content[track];
	const next = {
		...content,
		[track]: index === null ? [...blocks, block] : blocks.map((b, i) => (i === index ? block : b)),
	};
	if (index === null || !block.joined) return next;
	const otherTrack: WarmupTrack = track === "field" ? "goalkeeper" : "field";
	const start = startOf(blocks, index);
	const other = content[otherTrack];
	const twin = other.findIndex((b, i) => b.joined && startOf(other, i) === start);
	if (twin < 0) return next;
	return {
		...next,
		[otherTrack]: other.map((b, i) =>
			i === twin ? { ...b, title: block.title, text: block.text, minutes: block.minutes } : b,
		),
	};
}

export function removeBlock(
	content: WarmupContent,
	track: WarmupTrack,
	index: number,
): WarmupContent {
	return { ...content, [track]: content[track].filter((_, i) => i !== index) };
}

/** Moves a block one place earlier or later on its track. */
export function moveBlock(
	content: WarmupContent,
	track: WarmupTrack,
	index: number,
	direction: -1 | 1,
): WarmupContent {
	const to = index + direction;
	const blocks = [...content[track]];
	const moved = blocks[index];
	if (!moved || to < 0 || to >= blocks.length) return content;
	blocks.splice(index, 1);
	blocks.splice(to, 0, moved);
	return { ...content, [track]: blocks };
}
