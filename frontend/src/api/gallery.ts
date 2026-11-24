import type { PreparedMedia } from "@/utils/media/prepareMedia";
import { authFetch } from "./authFetch";
import { API_BASE_URL } from "./http";
import { putWithProgress } from "./presignedUpload";

export interface GalleryTeamRef {
	id: string;
	name: string;
}

export interface GalleryAlbum {
	id: string;
	title: string;
	/** ISO date the photos were taken. */
	takenOn: string;
	teams: GalleryTeamRef[];
	photoCount: number;
	videoCount: number;
	/** The cover's thumbnail, a signed link. */
	coverUrl: string | null;
	createdByName: string | null;
	createdAt: string;
	canManage: boolean;
}

export type GalleryItemKind = "PHOTO" | "VIDEO";

export interface GalleryItem {
	id: string;
	kind: GalleryItemKind;
	thumbUrl: string | null;
	mediaUrl: string | null;
	width: number | null;
	height: number | null;
	durationSeconds: number | null;
	cover: boolean;
	createdAt: string;
}

export interface GalleryAlbumDetail {
	album: GalleryAlbum;
	items: GalleryItem[];
}

export interface GalleryAlbumInput {
	title: string;
	takenOn: string;
	teamIds: string[];
}

interface UploadTarget {
	documentId: string;
	uploadUrl: string;
	headers: Record<string, string> | null;
}

const base = (teamId: string) => `${API_BASE_URL}/api/v1/coach/teams/${teamId}/gallery`;

/** The team's players whose guardian did not authorise images. */
export async function fetchNoImageConsent(teamId: string): Promise<{ id: string; name: string }[]> {
	const response = await authFetch(`${base(teamId)}/no-image-consent`);
	return response.json();
}

async function json<T>(response: Promise<Response>): Promise<T> {
	return (await response).json() as Promise<T>;
}

/** The teams of the same activity an album of [teamId] can be shared with. */
export const fetchGalleryTeams = (teamId: string) =>
	json<GalleryTeamRef[]>(authFetch(`${base(teamId)}/teams`));

export const fetchAlbums = (teamId: string) =>
	json<GalleryAlbum[]>(authFetch(`${base(teamId)}/albums`));

export const fetchAlbum = (teamId: string, albumId: string) =>
	json<GalleryAlbumDetail>(authFetch(`${base(teamId)}/albums/${albumId}`));

export const createAlbum = (teamId: string, input: GalleryAlbumInput) =>
	json<GalleryAlbum>(
		authFetch(`${base(teamId)}/albums`, { method: "POST", body: JSON.stringify(input) }),
	);

export const updateAlbum = (teamId: string, albumId: string, input: GalleryAlbumInput) =>
	json<GalleryAlbum>(
		authFetch(`${base(teamId)}/albums/${albumId}`, {
			method: "PUT",
			body: JSON.stringify(input),
		}),
	);

export async function deleteAlbum(teamId: string, albumId: string): Promise<void> {
	await authFetch(`${base(teamId)}/albums/${albumId}`, { method: "DELETE" });
}

export const setAlbumCover = (teamId: string, albumId: string, itemId: string) =>
	json<GalleryAlbum>(
		authFetch(`${base(teamId)}/albums/${albumId}/cover`, {
			method: "PUT",
			body: JSON.stringify({ itemId }),
		}),
	);

export async function deleteGalleryItem(
	teamId: string,
	albumId: string,
	itemId: string,
): Promise<void> {
	await authFetch(`${base(teamId)}/albums/${albumId}/items/${itemId}`, { method: "DELETE" });
}

/**
 * Sends one prepared photo or video: asks for two upload links, PUTs the file and its thumbnail
 * straight to storage, then confirms, after which the item shows in the album.
 */
export async function uploadGalleryItem(
	teamId: string,
	albumId: string,
	prepared: PreparedMedia,
	onProgress: (fraction: number) => void,
	signal?: AbortSignal,
): Promise<GalleryItem> {
	const items = `${base(teamId)}/albums/${albumId}/items`;
	const target = await json<{ itemId: string; media: UploadTarget; thumb: UploadTarget }>(
		authFetch(items, {
			method: "POST",
			body: JSON.stringify({
				kind: prepared.kind,
				fileName: prepared.fileName,
				contentType: prepared.contentType,
				fileSize: prepared.media.size,
				thumbSize: prepared.thumb.size,
				width: prepared.width,
				height: prepared.height,
				durationSeconds: prepared.durationSeconds,
			}),
			signal,
		}),
	);
	const total = prepared.media.size + prepared.thumb.size;
	await putWithProgress(
		target.thumb.uploadUrl,
		prepared.thumb,
		{ "Content-Type": "image/jpeg", ...target.thumb.headers },
		(f) => onProgress((f * prepared.thumb.size) / total),
		signal,
	);
	await putWithProgress(
		target.media.uploadUrl,
		prepared.media,
		{ "Content-Type": prepared.contentType, ...target.media.headers },
		(f) => onProgress((prepared.thumb.size + f * prepared.media.size) / total),
		signal,
	);
	return json<GalleryItem>(
		authFetch(`${items}/${target.itemId}/confirm`, { method: "POST", signal }),
	);
}
