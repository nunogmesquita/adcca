import type { DiagramFrame } from "@/api/coachMoves";
import { animationLength, momentAt } from "./moveAnimation";
import { court, paint } from "./movePicture";

/** H.264 needs even sides, and this is sharp on a phone while staying a small file. */
const WIDTH = 1280;
const PER_SECOND = 30;
const BITRATE = 4_000_000;

export interface MoveVideo {
	readonly blob: Blob;
	readonly extension: "mp4" | "webm";
}

/**
 * The whole move as a video, made as fast as the computer can rather than played in real time. MP4,
 * which every phone and WhatsApp open; WebM only where the browser cannot make one.
 */
export async function videoOf(frames: readonly DiagramFrame[], speed = 1): Promise<MoveVideo> {
	// Only a download needs the video library, so the editor opens without it.
	const { BufferTarget, CanvasSource, canEncodeVideo, Mp4OutputFormat, Output, WebMOutputFormat } =
		await import("mediabunny");
	const first = momentAt(frames, 0).frame;
	const { canvas, context } = court(first, WIDTH);
	canvas.height += canvas.height % 2;
	const size = { width: canvas.width, height: canvas.height, bitrate: BITRATE };
	const mp4 = await canEncodeVideo("avc", size);
	const target = new BufferTarget();
	const output = new Output({
		format: mp4 ? new Mp4OutputFormat() : new WebMOutputFormat(),
		target,
	});
	const source = new CanvasSource(canvas, { codec: mp4 ? "avc" : "vp9", bitrate: BITRATE });
	output.addVideoTrack(source, { frameRate: PER_SECOND });
	await output.start();
	const count = Math.ceil((animationLength(frames) / speed / 1000) * PER_SECOND);
	for (let i = 0; i < count; i++) {
		paint(context, momentAt(frames, (i * 1000 * speed) / PER_SECOND).frame, WIDTH);
		await source.add(i / PER_SECOND, 1 / PER_SECOND);
	}
	await output.finalize();
	if (!target.buffer) throw new Error("no video");
	return mp4
		? { blob: new Blob([target.buffer], { type: "video/mp4" }), extension: "mp4" }
		: { blob: new Blob([target.buffer], { type: "video/webm" }), extension: "webm" };
}
