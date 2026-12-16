/**
 * Turns a picked photo or video into what the team gallery stores, in the browser so the small
 * server never processes media:
 * - a photo becomes a JPEG at most 2048 px on its longest side, plus a 400 px thumbnail;
 * - a video goes as recorded (up to 5 minutes and 500 MB) but without its metadata, plus a
 *   thumbnail of an early frame.
 */

import { stripVideoMetadata } from "./stripVideoMetadata";

export const PHOTO_MAX_SIDE = 2048;
export const THUMB_MAX_SIDE = 400;
export const VIDEO_MAX_SECONDS = 300;
export const VIDEO_MAX_BYTES = 500 * 1024 * 1024;
const PHOTO_QUALITY = 0.85;
const THUMB_QUALITY = 0.75;

export type MediaKind = "PHOTO" | "VIDEO";

export interface PreparedMedia {
	kind: MediaKind;
	fileName: string;
	/** The file to store: the resized JPEG of a photo, the original video. */
	media: Blob;
	contentType: string;
	thumb: Blob;
	width: number;
	height: number;
	/** Whole seconds, videos only. */
	durationSeconds: number | null;
}

/** Why a file cannot go into the gallery, as a code the page turns into words. */
export class MediaProblem extends Error {
	constructor(readonly code: "unreadable" | "tooLong" | "tooLarge") {
		super(code);
	}
}

export function isVideo(file: File): boolean {
	return file.type.startsWith("video/") || /\.mov$/i.test(file.name);
}

/** The size that fits [width]×[height] inside a square of [maxSide], never enlarging. */
export function fitWithin(width: number, height: number, maxSide: number) {
	const scale = Math.min(1, maxSide / Math.max(width, height));
	return { width: Math.round(width * scale), height: Math.round(height * scale) };
}

function toJpeg(
	source: CanvasImageSource,
	width: number,
	height: number,
	quality: number,
): Promise<Blob> {
	const canvas = document.createElement("canvas");
	canvas.width = width;
	canvas.height = height;
	const context = canvas.getContext("2d");
	if (!context) return Promise.reject(new MediaProblem("unreadable"));
	context.drawImage(source, 0, 0, width, height);
	return new Promise((resolve, reject) =>
		canvas.toBlob(
			(blob) => (blob ? resolve(blob) : reject(new MediaProblem("unreadable"))),
			"image/jpeg",
			quality,
		),
	);
}

function jpegName(name: string): string {
	return `${name.replace(/\.[^.]+$/, "")}.jpg`;
}

async function preparePhoto(file: File): Promise<PreparedMedia> {
	let bitmap: ImageBitmap;
	try {
		// Turns the photo upright from its EXIF orientation, as phones expect.
		bitmap = await createImageBitmap(file, { imageOrientation: "from-image" });
	} catch {
		// Desktop browsers cannot read HEIC; iPhones hand over a JPEG copy instead.
		throw new MediaProblem("unreadable");
	}
	try {
		const full = fitWithin(bitmap.width, bitmap.height, PHOTO_MAX_SIDE);
		const small = fitWithin(bitmap.width, bitmap.height, THUMB_MAX_SIDE);
		const [media, thumb] = await Promise.all([
			toJpeg(bitmap, full.width, full.height, PHOTO_QUALITY),
			toJpeg(bitmap, small.width, small.height, THUMB_QUALITY),
		]);
		return {
			kind: "PHOTO",
			fileName: jpegName(file.name),
			media,
			contentType: "image/jpeg",
			thumb,
			width: full.width,
			height: full.height,
			durationSeconds: null,
		};
	} finally {
		bitmap.close();
	}
}

function once(target: HTMLVideoElement, event: string): Promise<void> {
	return new Promise((resolve, reject) => {
		target.addEventListener(event, () => resolve(), { once: true });
		target.addEventListener("error", () => reject(new MediaProblem("unreadable")), { once: true });
	});
}

/** The video's type as the server takes it; a .mov some browsers report without one. */
function videoType(file: File): string {
	if (file.type) return file.type;
	return /\.mov$/i.test(file.name) ? "video/quicktime" : "video/mp4";
}

async function prepareVideo(file: File): Promise<PreparedMedia> {
	if (file.size > VIDEO_MAX_BYTES) throw new MediaProblem("tooLarge");
	const url = URL.createObjectURL(file);
	const video = document.createElement("video");
	video.muted = true;
	video.playsInline = true;
	video.preload = "auto";
	try {
		const loaded = once(video, "loadeddata");
		video.src = url;
		await loaded;
		if (!Number.isFinite(video.duration) || video.duration > VIDEO_MAX_SECONDS + 0.5) {
			throw new MediaProblem("tooLong");
		}
		// A frame a moment in, past a black first frame.
		const seeked = once(video, "seeked");
		video.currentTime = Math.min(1, video.duration / 2);
		await seeked;
		const small = fitWithin(video.videoWidth, video.videoHeight, THUMB_MAX_SIDE);
		const thumb = await toJpeg(video, small.width, small.height, THUMB_QUALITY);
		return {
			kind: "VIDEO",
			fileName: file.name,
			// Where it was filmed stays on the phone; the gallery is seen by every family of the team.
			media: await withoutMetadata(file),
			contentType: videoType(file),
			thumb,
			width: video.videoWidth,
			height: video.videoHeight,
			durationSeconds: Math.round(video.duration),
		};
	} finally {
		video.removeAttribute("src");
		URL.revokeObjectURL(url);
	}
}

/** WebM is left as it is: phones record MP4 or QuickTime, which is where the location goes. */
function withoutMetadata(file: File): Promise<File> {
	const type = videoType(file);
	return type === "video/mp4" || type === "video/quicktime"
		? stripVideoMetadata(file)
		: Promise.resolve(file);
}

export function prepareMedia(file: File): Promise<PreparedMedia> {
	return isVideo(file) ? prepareVideo(file) : preparePhoto(file);
}

/** "4:58", how a video's length shows on its tile. */
export function formatDuration(seconds: number): string {
	const minutes = Math.floor(seconds / 60);
	return `${minutes}:${String(seconds % 60).padStart(2, "0")}`;
}
