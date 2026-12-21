import { withinConnectionTime } from "@/api/http";
import type { LivePlayer } from "./livePlayers";

/** Photos kept for a game with no network are this many pixels across: enough for a face on a card. */
const SIDE = 96;
const QUALITY = 0.8;

/**
 * A small copy of a player's photo, as a data URL to keep with the game: the photo's own link
 * stops working after a few minutes. Null when it cannot be had; the player then shows their
 * initial, and the game is still saved.
 */
export async function photoForOffline(url: string): Promise<string | null> {
	try {
		const response = await withinConnectionTime(fetch(url));
		if (!response.ok) return null;
		const image = await createImageBitmap(await response.blob());
		// Cropped to a square from the middle, as the round avatar shows it.
		const crop = Math.min(image.width, image.height);
		const canvas = document.createElement("canvas");
		canvas.width = SIDE;
		canvas.height = SIDE;
		const context = canvas.getContext("2d");
		if (!context) return null;
		context.drawImage(
			image,
			(image.width - crop) / 2,
			(image.height - crop) / 2,
			crop,
			crop,
			0,
			0,
			SIDE,
			SIDE,
		);
		image.close();
		const data = canvas.toDataURL("image/jpeg", QUALITY);
		return data.startsWith("data:image/") ? data : null;
	} catch {
		return null;
	}
}

/** Kept photos are data URLs; a link from the server is never kept. */
export const isKeptPhoto = (photoUrl: string | null | undefined): photoUrl is string =>
	Boolean(photoUrl?.startsWith("data:image/"));

/**
 * The players to keep for a game with no network, each with a small copy of their photo. A photo
 * kept before is used again rather than downloaded twice.
 */
export async function withOfflinePhotos(
	players: readonly LivePlayer[],
	kept: readonly LivePlayer[],
	load: (url: string) => Promise<string | null> = photoForOffline,
): Promise<LivePlayer[]> {
	const before = new Map(
		kept.filter((p) => isKeptPhoto(p.photoUrl)).map((p) => [p.id, p.photoUrl]),
	);
	return Promise.all(
		players.map(async (p) => {
			const photo = before.get(p.id) ?? (p.photoUrl ? await load(p.photoUrl) : null);
			const { photoUrl: _link, ...rest } = p;
			return photo ? { ...rest, photoUrl: photo } : rest;
		}),
	);
}

/** The same players with no photos: what is left of a game's copy once its photos are deleted. */
export const withoutPhotos = (players: readonly LivePlayer[]): LivePlayer[] =>
	players.map(({ photoUrl: _photo, ...rest }) => rest);
